import { afterEach, describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const installer = resolve('ops/frontend/install.sh');
const deployCommand = resolve('ops/frontend/mtms-deploy-frontend.sh');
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
  const docker = `#!/usr/bin/env bash
set -eu
printf '%s\\0' "$@" '' >> "$MTMS_TEST_LOG"
last=''
for argument in "$@"; do last="$argument"; done
digest="\${MTMS_TEST_MANIFEST_DIGEST:-sha256:${'f'.repeat(64)}}"
revision="\${MTMS_TEST_BACKEND_REVISION:-${'a'.repeat(40)}}"
case "$1" in
  compose)
    if [[ " $* " == *' ps -q '* ]]; then printf '%s-id\\n' "$last"; fi
    if [[ " $* " == *' up '* && -n "\${MTMS_TEST_FAIL_START:-}" && ! -f "$MTMS_TEST_FAILED" ]]; then
      touch "$MTMS_TEST_FAILED"
      exit 1
    fi
    ;;
  buildx)
    test -z "\${MTMS_TEST_REGISTRY_FAILURE:-}" || exit 1
    printf '{"digest":"%s"}\\n' "$digest"
    ;;
  inspect)
    if [[ "$last" == backend-id ]]; then echo backend-local-id; else echo caddy-local-id; fi
    ;;
  image)
    if [[ " $* " == *'{{.Id}}'* ]]; then echo backend-local-id; else printf '%s\\n' "$revision"; fi
    ;;
  run)
    if [[ " $* " == *' --entrypoint cat '* ]]; then
      printf '{"backendRevision":"${'a'.repeat(40)}"}\\n'
    elif [[ " $* " == *' --entrypoint node '* ]]; then
      cat > /dev/null
      if [[ "$last" == *.digest ]]; then printf '%s\\n' "$digest"; else printf '${'a'.repeat(40)}\\n'; fi
    fi
    ;;
esac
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
    MTMS_FRONTEND_PACKAGE_DIR: resolve('ops/frontend'),
    MTMS_TEST_LOG: join(root, 'calls.jsonl'),
    MTMS_TEST_FAILED: join(root, 'failed'),
  };
  return {
    deploy,
    original,
    run: (extra: Record<string, string> = {}, image = frontendImage) =>
      execute('bash', [installer, image], { env: { ...env, ...extra } }),
    runLatest: (extra: Record<string, string> = {}, args: string[] = []) =>
      execute('bash', [deployCommand, ...args], { env: { ...env, ...extra } }),
    calls: async () =>
      (await readFile(env.MTMS_TEST_LOG, 'utf8'))
        .split('\0\0')
        .filter(Boolean)
        .map((line) => line.split('\0')),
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

describe('one-command frontend DEV deployment', { timeout: 20000 }, () => {
  it('requires root and accepts no arguments before accessing the registry', async () => {
    const state = await setup();
    await expect(state.runLatest({ MTMS_TEST_UID: '1000' })).rejects.toMatchObject({ code: 2 });
    await expect(state.runLatest({}, ['unexpected'])).rejects.toMatchObject({ code: 2 });
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    await expect(readFile(join(state.deploy, 'frontend/.env.frontend'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
  it('resolves the DEV channel once and deploys exactly that immutable image through the installer', async () => {
    const state = await setup();
    await state.runLatest();
    const calls = await state.calls();
    expect(calls.filter((args) => args[0] === 'buildx')).toEqual([
      [
        'buildx',
        'imagetools',
        'inspect',
        '--format',
        '{{json .Manifest}}',
        'ghcr.io/drebinui/mtms-frontend:dev',
      ],
    ]);
    expect(calls.filter((args) => args[0] === 'pull')).toEqual([['pull', frontendImage]]);
    const parser = calls.find((args) => args.includes('node') && args.at(-1)?.endsWith('.digest'));
    expect(parser).toEqual(
      expect.arrayContaining(['--network', 'none', '--read-only', '--pull', 'never', backendImage]),
    );
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      frontendImage,
    );
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
  });
  it('leaves the current deployment intact on registry errors or invalid manifest digests', async () => {
    const state = await setup(true);
    await expect(state.runLatest({ MTMS_TEST_REGISTRY_FAILURE: '1' })).rejects.toMatchObject({
      code: 1,
    });
    await expect(
      state.runLatest({ MTMS_TEST_MANIFEST_DIGEST: 'mutable-or-malformed' }),
    ).rejects.toMatchObject({ code: 1 });
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      previousImage,
    );
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    expect((await state.calls()).some((args) => args.includes('up') || args[0] === 'pull')).toBe(
      false,
    );
  });
  it('preserves the installer compatibility checks, lock and rollback', async () => {
    const state = await setup(true);
    await expect(state.runLatest({ MTMS_TEST_LOCKED: '1' })).rejects.toMatchObject({ code: 1 });
    await expect(
      state.runLatest({ MTMS_TEST_BACKEND_REVISION: 'd'.repeat(40) }),
    ).rejects.toMatchObject({ code: 1 });
    await expect(state.runLatest({ MTMS_TEST_FAIL_START: '1' })).rejects.toMatchObject({ code: 1 });
    expect(await readFile(join(state.deploy, 'frontend/.env.frontend'), 'utf8')).toContain(
      previousImage,
    );
    expect(await readFile(join(state.deploy, 'Caddyfile'), 'utf8')).toBe('original proxy\n');
    expect(await readFile(join(state.deploy, '.env.dev'), 'utf8')).toBe(state.original);
  });
});
