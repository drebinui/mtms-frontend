import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const image = process.env.MTMS_FRONTEND_IMAGE || 'mtms-frontend:ci';
const runId = randomUUID();
const name = `mtms-image-test-${runId}`;
const label = `dev.mtms.frontend-image-test=${runId}`;
async function docker(args) {
  return execute('docker', args, { timeout: 30000, maxBuffer: 1024 * 1024 });
}
async function removeContainer() {
  try {
    const { stdout } = await docker([
      'inspect',
      '--format',
      '{{ index .Config.Labels "dev.mtms.frontend-image-test" }}',
      name,
    ]);
    if (stdout.trim() === runId) await docker(['rm', '--force', '--volumes', name]);
  } catch {
    /* Only the owned container is eligible for cleanup. */
  }
}
async function start() {
  await docker([
    'run',
    '--detach',
    '--pull',
    'never',
    '--name',
    name,
    '--label',
    label,
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges:true',
    '--tmpfs',
    '/tmp:rw,noexec,nosuid,size=16m',
    '--mount',
    `type=volume,src=${name},dst=/srv/retained`,
    '--publish',
    '127.0.0.1::8080',
    image,
  ]);
  const { stdout } = await docker(['port', name, '8080/tcp']);
  const port = /^127\.0\.0\.1:(\d+)$/m.exec(stdout)?.[1];
  assert.ok(port, 'The image test port must be loopback-only.');
  const origin = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      if ((await fetch(origin + '/healthz')).ok) return origin;
    } catch {
      /* Startup is bounded. */
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error('Frontend image did not become ready.');
}
try {
  await docker(['volume', 'create', '--label', label, name]);
  let origin = await start();
  assert.equal((await docker(['exec', name, 'id', '-u'])).stdout.trim(), '10001');
  const html = await fetch(origin + '/shipments/example');
  assert.equal(html.status, 200);
  assert.equal(html.headers.get('cache-control'), 'no-cache');
  const asset = (await html.text()).match(/src="(\/assets\/[^" ]+\.js)"/)?.[1];
  assert.ok(asset, 'Built HTML must reference a hashed JavaScript entry.');
  assert.equal((await fetch(origin + '/favicon.svg')).status, 200);
  const js = await fetch(origin + asset);
  assert.equal(js.status, 200);
  assert.match(js.headers.get('cache-control'), /immutable/);
  for (const path of [
    '/assets/missing.js',
    '/missing.js',
    '/assets/missing.css',
    '/api/v1/users/me',
    '/socket.io/',
  ]) {
    const result = await fetch(origin + path);
    assert.equal(result.status, 404, path);
    assert.doesNotMatch(result.headers.get('content-type') || '', /text\/html/, path);
    assert.doesNotMatch(result.headers.get('cache-control') || '', /immutable/, path);
  }
  assert.equal((await fetch(origin + asset, { method: 'POST' })).status, 405);
  const metadata = await (await fetch(origin + '/release.json')).json();
  assert.match(metadata.backendRevision, /^[a-f0-9]{40}$/);
  assert.match(metadata.contractSha256, /^[a-f0-9]{64}$/);
  await docker([
    'exec',
    name,
    'sh',
    '-ec',
    'printf "previous-release" > /srv/retained/assets/previous-release.js',
  ]);
  await removeContainer();
  origin = await start();
  assert.equal(
    await (await fetch(origin + '/assets/previous-release.js')).text(),
    'previous-release',
  );
  assert.equal((await fetch(origin + asset)).status, 200);
  console.log(
    'Frontend image passed routing, caching, non-root/read-only startup and retained-asset checks.',
  );
} finally {
  await removeContainer();
  try {
    await docker(['volume', 'rm', name]);
  } catch {
    /* No other volume is removed. */
  }
}
