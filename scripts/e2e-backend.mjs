import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

// This harness never loads .env, starts the configured backend server, or accesses
// the operator's database. Only its uniquely labelled disposable container is removed.
const execute = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const backendRoot = resolve(process.env.MTMS_BACKEND_DIR || resolve(root, '../mtms-backend'));
const backendRequire = createRequire(resolve(backendRoot, 'package.json'));
const { require: requireTs } = backendRequire('tsx/cjs/api');
const source = (path) => requireTs(resolve(backendRoot, 'src', path), import.meta.url);
const { fixturePassword, fixtureOrganizations, fixtureAccounts } = requireTs(
  resolve(root, 'tests/e2e/fixtures.ts'),
  import.meta.url,
);
const runId = randomUUID();
const containerName = `mtms-frontend-e2e-${runId}`;
const label = `dev.mtms.frontend-e2e=${runId}`;
const postgresPassword = 'isolated-frontend-e2e-not-a-real-secret';
const databaseName = 'mtms_frontend_e2e_test';
const postgresUser = 'frontend_e2e';
let database;
let server;
let containerAttempted = false;
let stopping = false;
let shutdownRequested = false;
let startupStage = 'loading';

async function docker(args) {
  return execute('docker', args, { timeout: 30_000, maxBuffer: 1024 * 1024 });
}

async function cleanup() {
  if (stopping) return;
  stopping = true;
  try {
    if (server) {
      server.closeAllConnections();
      await new Promise((done) => server.close(done));
    }
    if (database) {
      let cleanupTimer;
      try {
        await Promise.race([
          database.destroy(),
          new Promise((done) => {
            cleanupTimer = setTimeout(done, 3000);
          }),
        ]);
      } finally {
        clearTimeout(cleanupTimer);
      }
    }
  } finally {
    if (containerAttempted) {
      try {
        const { stdout: owner } = await docker([
          'inspect',
          '--format',
          '{{ index .Config.Labels "dev.mtms.frontend-e2e" }}',
          containerName,
        ]);
        if (owner.trim() === runId) await docker(['rm', '--force', containerName]);
      } catch {
        // A --rm container may already have stopped; never remove anything else.
      }
    }
  }
}

async function start() {
  const port = Number(process.env.MTMS_E2E_BACKEND_PORT || '3010');
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw new Error('Invalid E2E backend port.');
  containerAttempted = true;
  startupStage = 'starting disposable database container';
  await docker([
    'run',
    '--detach',
    '--rm',
    '--name',
    containerName,
    '--label',
    label,
    '--publish',
    '127.0.0.1::5432',
    '--tmpfs',
    '/var/lib/postgresql:rw,size=512m',
    '--env',
    `POSTGRES_DB=${databaseName}`,
    '--env',
    `POSTGRES_USER=${postgresUser}`,
    '--env',
    `POSTGRES_PASSWORD=${postgresPassword}`,
    'postgres:18',
  ]);
  startupStage = 'resolving disposable database port';
  const { stdout: mapping } = await docker(['port', containerName, '5432/tcp']);
  const match = /^127\.0\.0\.1:(\d+)$/m.exec(mapping.trim());
  if (!match) throw new Error('Disposable database must have one loopback port.');
  const connection = {
    host: '127.0.0.1',
    port: Number(match[1]),
    user: postgresUser,
    password: postgresPassword,
    database: databaseName,
  };
  // Never accept an externally supplied DATABASE_URL, including inherited values.
  database = backendRequire('knex')({
    client: 'pg',
    connection: { ...connection, connectionTimeoutMillis: 2000 },
    pool: { min: 0, max: 4 },
    acquireConnectionTimeout: 2000,
    log: { warn() {}, error() {}, debug() {}, deprecate() {} },
  });
  let ready = false;
  startupStage = 'waiting for disposable database';
  for (let attempt = 0; attempt < 60 && !shutdownRequested; attempt += 1) {
    try {
      await docker([
        'exec',
        containerName,
        'pg_isready',
        '--host',
        '127.0.0.1',
        '--username',
        postgresUser,
        '--dbname',
        databaseName,
      ]);
      await database.raw('SELECT 1');
      ready = true;
      break;
    } catch {
      await new Promise((done) => setTimeout(done, 250));
    }
  }
  if (!ready || shutdownRequested) throw new Error('Disposable database did not become ready.');
  const migrations = [
    '20261114000000_create_organizations.ts',
    '20261114000001_create_users.ts',
    '20261114000009_create_refresh_tokens.ts',
    '20261115000000_add_super_admin_role.ts',
  ];
  startupStage = 'applying isolated test migrations';
  await database.transaction(async (transaction) => {
    for (const name of migrations) await source(`database/migrations/${name}`).up(transaction);
  });
  startupStage = 'creating synthetic test identities';
  const { hashPassword } = source('modules/auth/password.ts');
  const passwordHash = await hashPassword(fixturePassword);
  await database('organizations').insert(
    Object.entries(fixtureOrganizations).map(([name, id]) => ({ id, name: `E2E ${name}` })),
  );
  await database('users').insert(
    fixtureAccounts.map((account) => ({
      organization_id: fixtureOrganizations[account.organization],
      email: account.email,
      first_name: account.firstName,
      last_name: account.lastName,
      role: account.role,
      password_hash: passwordHash,
    })),
  );
  startupStage = 'loading existing backend application';
  const { createApp } = source('app.ts');
  const { AuthService } = source('modules/auth/auth.service.ts');
  const { UsersService } = source('modules/users/users.service.ts');
  const logger = source('logging/logger.ts').createLogger({
    LOG_LEVEL: 'silent',
    APP_ENV: 'local',
  });
  const service = new AuthService(database, 'frontend-e2e-access-secret-is-synthetic-only');
  const app = createApp(
    logger,
    async () => {
      try {
        await database.raw('SELECT 1');
        return true;
      } catch {
        return false;
      }
    },
    { service, secureCookie: false },
    { users: new UsersService(database) },
  );
  server = createServer(app);
  startupStage = 'binding loopback HTTP server';
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', done);
  });
  console.log(`Disposable real backend ready at http://127.0.0.1:${port}/health`);
}

const startup = start();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    shutdownRequested = true;
    void startup
      .catch(() => {})
      .then(cleanup)
      .finally(() => process.exit(0));
  });
void startup.catch(async (error) => {
  // Avoid printing transport/SQL errors that could include configured credentials.
  console.error(
    `Disposable E2E backend startup failed while ${startupStage}. Check Docker access and the backend dependency installation.`,
  );
  console.error(error instanceof Error ? error.name : 'Unknown failure');
  if (error instanceof Error) console.error(error.stack?.split('\n').slice(1, 4).join('\n'));
  await cleanup();
  process.exit(1);
});
