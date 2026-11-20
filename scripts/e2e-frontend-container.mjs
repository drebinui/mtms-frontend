import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fixtureProxyNetwork } from '../tests/e2e/fixtures.ts';

const execute = promisify(execFile);
const runId = randomUUID();
const prefix = `mtms-release-e2e-${runId}`;
const label = `dev.mtms.frontend-release-e2e=${runId}`;
const image = process.env.MTMS_E2E_CONTAINER_IMAGE;
if (!image || !/^[a-zA-Z0-9][a-zA-Z0-9._/:@-]+$/.test(image))
  throw new Error('A checked local frontend image is required.');
const temporary = await mkdtemp(join(tmpdir(), prefix));
let stopping = false;
let cleanupPromise;
let monitor;
async function docker(args) {
  return execute('docker', args, { timeout: 30000, maxBuffer: 1024 * 1024 });
}
function cleanup() {
  return (cleanupPromise ??= stop());
}
async function stop() {
  stopping = true;
  clearInterval(monitor);
  // Names include our UUID. Check ownership before removing even these resources.
  for (const suffix of ['edge', 'frontend']) {
    const name = `${prefix}-${suffix}`;
    try {
      const { stdout } = await docker([
        'inspect',
        '--format',
        '{{ index .Config.Labels "dev.mtms.frontend-release-e2e" }}',
        name,
      ]);
      if (stdout.trim() === runId) await docker(['rm', '--force', '--volumes', name]);
    } catch {
      /* An already removed test container needs no further cleanup. */
    }
  }
  for (const resource of ['network', 'volume']) {
    try {
      await docker([resource, 'rm', prefix]);
    } catch {
      /* Only our names are considered. */
    }
  }
  await rm(temporary, { recursive: true, force: true });
}
async function start() {
  await docker([
    'network',
    'create',
    '--label',
    label,
    '--subnet',
    fixtureProxyNetwork.subnet,
    prefix,
  ]);
  await docker(['volume', 'create', '--label', label, prefix]);
  await docker([
    'run',
    '--detach',
    '--pull',
    'never',
    '--name',
    `${prefix}-frontend`,
    '--label',
    label,
    '--network',
    prefix,
    '--network-alias',
    'frontend',
    '--ip',
    fixtureProxyNetwork.frontendAddress,
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges:true',
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,size=16m',
    '--mount',
    `type=volume,src=${prefix},dst=/srv/retained`,
    image,
  ]);
  const edge = await readFile(new URL('../ops/frontend/Caddyfile.edge', import.meta.url), 'utf8');
  await writeFile(
    join(temporary, 'Caddyfile'),
    '{\n admin off\n local_certs\n}\n' +
      edge.replaceAll('backend:3000', 'host.docker.internal:3010'),
  );
  const args = [
    'run',
    '--detach',
    '--pull',
    'never',
    '--name',
    `${prefix}-edge`,
    '--label',
    label,
    '--network',
    prefix,
    '--ip',
    fixtureProxyNetwork.caddyAddress,
    '--publish',
    '127.0.0.1:8443:8443',
    '--env',
    'DEV_API_DOMAIN=https://127.0.0.1:8443',
    '--env',
    'DEV_APP_DOMAIN=https://localhost:8443',
    '--mount',
    `type=bind,src=${join(temporary, 'Caddyfile')},dst=/etc/caddy/Caddyfile,readonly`,
  ];
  if (process.platform === 'linux') args.push('--add-host', 'host.docker.internal:host-gateway');
  args.push(
    'caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0',
  );
  await docker(args);
  let checking = false;
  monitor = setInterval(() => {
    if (checking || stopping) return;
    checking = true;
    void docker([
      'inspect',
      '--format',
      '{{.State.Running}}',
      `${prefix}-frontend`,
      `${prefix}-edge`,
    ])
      .then(({ stdout }) => {
        if (
          stdout
            .trim()
            .split('\n')
            .some((value) => value !== 'true')
        )
          throw new Error('An isolated frontend container stopped.');
      })
      .catch(async () => {
        // An in-flight inspection can observe containers removed by shutdown.
        // It must not exit while the signal handler is still cleaning up.
        if (stopping) return;
        console.error('An isolated frontend container stopped before test cleanup.');
        await cleanup();
        process.exit(1);
      })
      .finally(() => {
        checking = false;
      });
  }, 3000);
  console.log('Isolated production image and Caddy HTTPS proxy started on https://localhost:8443.');
}
const startup = start();
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    void startup
      .catch(() => {})
      .then(cleanup)
      .finally(() => process.exit(0));
  });
void startup.catch(async (error) => {
  console.error(
    'Isolated production frontend startup failed. Check the local image, Docker and port 8443.',
  );
  // Startup arguments contain only synthetic origins, image names and local paths.
  console.error(error?.stderr?.trim() || error.message);
  await cleanup();
  process.exit(1);
});
