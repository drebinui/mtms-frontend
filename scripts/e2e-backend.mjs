import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { isIPv4 } from 'node:net';

// This harness never loads .env, starts the configured backend server, or accesses
// the operator's database. Only its uniquely labelled disposable container is removed.
const execute = promisify(execFile);
const root = fileURLToPath(new URL('..', import.meta.url));
const backendRoot = resolve(process.env.MTMS_BACKEND_DIR || resolve(root, '../mtms-backend'));
const backendRequire = createRequire(resolve(backendRoot, 'package.json'));
const { require: requireTs } = backendRequire('tsx/cjs/api');
const source = (path) => requireTs(resolve(backendRoot, 'src', path), import.meta.url);
const {
  fixturePassword,
  fixtureOrganizations,
  fixtureAccounts,
  fixtureLocationIds,
  fixtureShipmentIds,
  fixtureProxyNetwork,
} = requireTs(resolve(root, 'tests/e2e/fixtures.ts'), import.meta.url);
const runId = randomUUID();
const containerName = `mtms-frontend-e2e-${runId}`;
const label = `dev.mtms.frontend-e2e=${runId}`;
const postgresPassword = 'isolated-frontend-e2e-not-a-real-secret';
const databaseName = 'mtms_frontend_e2e_test';
const postgresUser = 'frontend_e2e';
let database;
let server;
let realtime;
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
    if (realtime) {
      await realtime.close();
      realtime = undefined;
    }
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
  const secureCookie = process.env.MTMS_E2E_SECURE_COOKIE === '1';
  const host = process.env.MTMS_E2E_BACKEND_HOST || '127.0.0.1';
  if (
    !isIPv4(host) ||
    (host !== '127.0.0.1' &&
      (!secureCookie || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)))
  )
    throw new Error('E2E backend must bind to loopback or the private Docker bridge.');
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
    '20261114000002_create_carriers.ts',
    '20261114000003_create_locations.ts',
    '20261114000004_create_shipments.ts',
    '20261114000005_create_shipment_legs.ts',
    '20261114000006_create_shipment_events.ts',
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
  await database('users').insert(
    Array.from({ length: 125 }, (_, index) => ({
      organization_id: fixtureOrganizations.north,
      email: `north-user-${String(index + 1).padStart(3, '0')}@frontend-e2e.test`,
      first_name: 'Synthetic',
      last_name: `User ${index + 1}`,
      role: index % 2 === 0 ? 'customer' : 'dispatcher',
      password_hash: passwordHash,
      created_at: new Date('2026-01-01T00:00:00Z'),
    })),
  );
  startupStage = 'creating synthetic reference catalogs';
  const createdAt = new Date('2026-01-01T00:00:00Z');
  await database('locations').insert([
    ...Array.from({ length: 125 }, (_, index) => ({
      name: `North location ${String(index + 1).padStart(3, '0')}`,
      organization_id: fixtureOrganizations.north,
      type: 'CITY',
      country_code: 'DE',
      city: 'Berlin',
      latitude: 52,
      longitude: 13,
      created_at: createdAt,
    })),
    {
      id: fixtureLocationIds.shared,
      name: 'Shared airport',
      organization_id: null,
      type: 'AIRPORT',
      country_code: 'DE',
      city: 'Frankfurt',
      latitude: 50,
      longitude: 8,
      iata_code: 'FRA',
      created_at: createdAt,
    },
    {
      id: fixtureLocationIds.north,
      name: 'North airport',
      organization_id: fixtureOrganizations.north,
      type: 'AIRPORT',
      country_code: 'DE',
      city: 'Berlin',
      latitude: 52,
      longitude: 13,
      iata_code: 'BER',
      created_at: createdAt,
    },
    {
      id: fixtureLocationIds.south,
      name: 'South airport',
      organization_id: fixtureOrganizations.south,
      type: 'AIRPORT',
      country_code: 'ES',
      city: 'Madrid',
      latitude: 40,
      longitude: -3,
      iata_code: 'MAD',
      created_at: createdAt,
    },
  ]);
  await database('carriers').insert([
    ...Array.from({ length: 125 }, (_, index) => ({
      name: `North carrier ${String(index + 1).padStart(3, '0')}`,
      organization_id: fixtureOrganizations.north,
      transport_mode: 'ROAD',
      created_at: createdAt,
    })),
    {
      name: 'Shared air partner',
      organization_id: null,
      transport_mode: 'AIR',
      created_at: createdAt,
    },
    {
      name: 'North air partner',
      organization_id: fixtureOrganizations.north,
      transport_mode: 'AIR',
      created_at: createdAt,
    },
    {
      name: 'South air partner',
      organization_id: fixtureOrganizations.south,
      transport_mode: 'AIR',
      created_at: createdAt,
    },
  ]);
  startupStage = 'loading existing backend application';
  const dispatcher = await database('users')
    .where({ email: 'dispatcher@frontend-e2e.test' })
    .first();
  const globalActor = await database('users').where({ email: 'global@frontend-e2e.test' }).first();
  await database('shipments').insert([
    ...Array.from({ length: 45 }, (_, index) => ({
      id:
        index === 0
          ? fixtureShipmentIds.north
          : `77777777-7777-4777-8777-${String(index + 100).padStart(12, '0')}`,
      organization_id: fixtureOrganizations.north,
      reference_number: `NORTH-REF-${String(index + 1).padStart(3, '0')}`,
      origin_location_id: fixtureLocationIds.north,
      destination_location_id: fixtureLocationIds.shared,
      status: 'DRAFT',
      description: 'Synthetic shipment draft',
      created_by: dispatcher.id,
      created_at: createdAt,
    })),
    {
      id: fixtureShipmentIds.south,
      organization_id: fixtureOrganizations.south,
      reference_number: 'SOUTH-REF-001',
      origin_location_id: fixtureLocationIds.south,
      destination_location_id: fixtureLocationIds.shared,
      status: 'DRAFT',
      description: 'South shipment',
      created_by: globalActor.id,
      created_at: createdAt,
    },
    {
      id: fixtureShipmentIds.completed,
      organization_id: fixtureOrganizations.north,
      reference_number: 'NORTH-COMPLETED',
      origin_location_id: fixtureLocationIds.north,
      destination_location_id: fixtureLocationIds.shared,
      status: 'COMPLETED',
      description: 'Completed shipment',
      created_by: dispatcher.id,
      created_at: createdAt,
    },
  ]);
  await database('shipment_legs').insert({
    shipment_id: fixtureShipmentIds.completed,
    sequence: 1,
    transport_mode: 'ROAD',
    origin_location_id: fixtureLocationIds.north,
    destination_location_id: fixtureLocationIds.shared,
    status: 'COMPLETED',
  });
  const { createApp } = source('app.ts');
  const { AuthService } = source('modules/auth/auth.service.ts');
  const { UsersService } = source('modules/users/users.service.ts');
  const { LocationsService } = source('modules/locations/locations.service.ts');
  const { CarriersService } = source('modules/carriers/carriers.service.ts');
  const { ShipmentsService } = source('modules/shipments/shipments.service.ts');
  const { ShipmentLegsService } = source('modules/shipment-legs/shipment-legs.service.ts');
  const logger = source('logging/logger.ts').createLogger({
    LOG_LEVEL: 'silent',
    APP_ENV: 'local',
  });
  const service = new AuthService(database, 'frontend-e2e-access-secret-is-synthetic-only');
  const { createShipmentSockets } = source('websocket/shipment-sockets.ts');
  const { findShipment } = source('modules/shipments/shipments.repository.ts');
  realtime = createShipmentSockets({
    auth: service,
    logger,
    hasShipment: async (scope, id) => Boolean(await findShipment(database, scope, id)),
  });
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
    { service, secureCookie },
    {
      users: new UsersService(database),
      locations: new LocationsService(database),
      carriers: new CarriersService(database),
      shipments: new ShipmentsService(database, realtime.publish),
      shipmentLegs: new ShipmentLegsService(database, realtime.publish),
    },
    secureCookie
      ? [process.platform === 'linux' ? fixtureProxyNetwork.caddyAddress : '127.0.0.1']
      : [],
  );
  server = createServer(app);
  realtime.attach(server);
  startupStage = 'binding loopback HTTP server';
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(port, host, done);
  });
  console.log(`Disposable real backend ready at http://${host}:${port}/health`);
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
