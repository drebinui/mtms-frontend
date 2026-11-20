import { afterEach, describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const installer = resolve('ops/frontend/install.sh');
const backendImage = 'ghcr.io/drebinui/mtml-backend@sha256:' + 'b'.repeat(64);
const frontendImage = 'ghcr.io/drebinui/mtms-frontend@sha256:' + 'f'.repeat(64);
const previousImage = 'ghcr.io/drebinui/mtms-frontend@sha256:' + 'c'.repeat(64);
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});
async function setup(previous = false) {
  const root = await mkdtemp(join(tmpdir(), 'mtms-deploy-test-'));
  roots.push(root);
  const deploy = join(root, 'deploy');
  const bin = join(root, 'bin');
  await mkdir(deploy);
  await mkdir(bin);
  const original = `BACKEND_IMAGE=${backendImage}\nDEV_API_DOMAIN=api.dev.mtmls.online\nJWT_ACCESS_SECRET=synthetic-only\n`;
  await writeFile(join(deploy, '.env.dev'), original);
  await writeFile(join(deploy, 'Caddyfile'), 'original proxy\n');
  await writeFile(join(deploy, 'compose.dev.yaml'), 'original backend\n');
  await writeFile(join(deploy, 'compose.https.yaml'), 'original HTTPS\n');
  if (previous) {
    await mkdir(join(deploy, 'frontend'));
    await writeFile(join(deploy, 'frontend/.env.frontend'), `FRONTEND_IMAGE=${previousImage}\n`);
    await writeFile(join(deploy, 'frontend/compose.frontend.yaml'), 'previous frontend compose\n');
  }
  const docker = `#!${process.execPath}
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.MTMS_TEST_LOG, JSON.stringify(args) + '\\n');
if (args[0] === 'compose') {
  if (args.includes('ps')) console.log(args.at(-1) + '-id');
  if (args.includes('up') && process.env.MTMS_TEST_FAIL_START && !fs.existsSync(process.env.MTMS_TEST_FAILED)) {
    fs.writeFileSync(process.env.MTMS_TEST_FAILED, 'failed once'); process.exit(1);
  }
} else if (args[0] === 'inspect') {
  console.log(args.at(-1) === 'backend-id' ? 'backend-local-id' : 'caddy-local-id');
} else if (args[0] === 'image' && args.includes('inspect')) {
  console.log(args.includes('{{.Id}}') ? 'backend-local-id' : (process.env.MTMS_TEST_BACKEND_REVISION || 'a'.repeat(40)));
} else if (args[0] === 'run' && args.includes('cat')) {
  console.log(JSON.stringify({backendRevision: 'a'.repeat(40)}));
} else if (args[0] === 'run' && args.includes('node')) {
  fs.readFileSync(0); console.log('a'.repeat(40));
}
`;
  await writeFile(join(bin, 'docker'), docker, { mode: 0o755 });
  await writeFile(join(bin, 'id'), '#!/bin/sh\nprintf "%s\\n" "${MTMS_TEST_UID:-0}"\n', {
    mode: 0o755,
  });
  await writeFile(join(bin, 'flock'), '#!/bin/sh\ntest -z "${MTMS_TEST_LOCKED:-}"\n', {
    mode: 0o755,
  });
  await writeFile(join(bin, 'curl'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
  const env = {
    ...process.env,
    PATH: bin + ':' + process.env.PATH,
    MTMS_FRONTEND_DEPLOY_DIR: deploy,
    MTMS_FRONTEND_BACKUP_ROOT: join(root, 'backups'),
    MTMS_TEST_LOG: join(root, 'calls.jsonl'),
    MTMS_TEST_FAILED: join(root, 'failed'),
  };
  return {
    deploy,
    original,
    run: (extra: Record<string, string> = {}, image = frontendImage) =>
      execute('bash', [installer, image], { env: { ...env, ...extra } }),
    calls: async () =>
      (await readFile(env.MTMS_TEST_LOG, 'utf8'))
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line) as string[]),
  };
}
describe('DEV frontend deployment boundaries', { timeout: 20000 }, () => {
  it('rejects missing privilege, mutable image tags and concurrent deployments before Docker work', async () => {
    const state = await setup();
    await expect(state.run({ MTMS_TEST_UID: '1000' })).rejects.toMatchObject({ code: 2 });
    await expect(state.run({}, 'ghcr.io/drebinui/mtms-frontend:dev')).rejects.toMatchObject({
      code: 2,
    });
    await expect(state.run({ MTMS_TEST_LOCKED: '1' })).rejects.toMatchObject({ code: 1 });
    await expect(readFile(join(state.deploy, 'frontend/.env.frontend'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
  });
  it('rejects a backend revision mismatch before changing the existing proxy or frontend', async () => {
    const state = await setup(true);
    await expect(state.run({ MTMS_TEST_BACKEND_REVISION: 'd'.repeat(40) })).rejects.toMatchObject({
      code: 1,
    });
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      previousImage,
    );
    expect((await state.calls()).some((args) => args.includes('up'))).toBe(false);
  });
  it('deploys only the frontend, records the compatible backend and reloads the same Caddy mount', async () => {
    const state = await setup();
    await state.run();
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      `COMPATIBLE_BACKEND_IMAGE=${backendImage}`,
    );
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toContain('dev.mtmls.online');
    const calls = await state.calls();
    expect(calls.filter((args) => args.includes('up')).map((args) => args.at(-1))).toEqual([
      'frontend',
    ]);
    expect(calls.some((args) => args.includes('reload'))).toBe(true);
    expect(calls.some((args) => args.includes('latest') || args.includes('down'))).toBe(false);
  });
  it('restores an existing frontend and proxy when the new frontend cannot start', async () => {
    const state = await setup(true);
    await expect(state.run({ MTMS_TEST_FAIL_START: '1' })).rejects.toMatchObject({ code: 1 });
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      previousImage,
    );
    expect(await readFile(join(state.deploy, 'frontend/compose.frontend.yaml'), 'utf8')).toBe(
      'previous frontend compose\n',
    );
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    expect((await state.calls()).filter((args) => args.includes('up'))).toHaveLength(2);
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
  });
  it('removes only the new frontend on failed first installation and retains backend configuration', async () => {
    const state = await setup();
    await expect(state.run({ MTMS_TEST_FAIL_START: '1' })).rejects.toMatchObject({ code: 1 });
    expect(
      (await state.calls()).filter((args) => args.includes('rm')).map((args) => args.at(-1)),
    ).toEqual(['frontend']);
    await expect(readFile(join(state.deploy, 'frontend/.env.frontend'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
  });
});
