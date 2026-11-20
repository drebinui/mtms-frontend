import { afterEach, describe, expect, it } from 'vitest';
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const roots: string[] = [];
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});
async function setup(files = ['b.spec.ts', 'a.spec.ts']) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'mtms-browser-runner-')));
  roots.push(root);
  await Promise.all(
    ['scripts', 'tests/e2e', 'node_modules/@playwright/test'].map((path) =>
      mkdir(join(root, path), { recursive: true }),
    ),
  );
  await copyFile(
    resolve('scripts/run-browser-suite.mjs'),
    join(root, 'scripts/run-browser-suite.mjs'),
  );
  for (const file of [...files, 'fixtures.ts']) await writeFile(join(root, 'tests/e2e', file), '');
  await mkdir(join(root, 'tests/e2e/directory.spec.ts'));
  const log = join(root, 'calls.jsonl');
  await writeFile(
    join(root, 'node_modules/@playwright/test/cli.js'),
    `
    const fs = require('node:fs');
    const args = process.argv.slice(2);
    fs.appendFileSync(process.env.MTMS_RUNNER_LOG, JSON.stringify({
      args, pid: process.pid, cwd: process.cwd(),
      browsers: process.env.PLAYWRIGHT_BROWSERS_PATH,
      image: process.env.MTMS_E2E_CONTAINER_IMAGE,
      backend: process.env.MTMS_BACKEND_DIR,
    }) + '\\n');
    if (args.includes(process.env.MTMS_RUNNER_FAIL)) process.exit(7);
  `,
  );
  return {
    root,
    run: (args: string[] = [], extra: Record<string, string> = {}) =>
      execute(process.execPath, [join(root, 'scripts/run-browser-suite.mjs'), ...args], {
        cwd: tmpdir(),
        env: {
          ...process.env,
          PLAYWRIGHT_BROWSERS_PATH: 'caller-value',
          MTMS_RUNNER_LOG: log,
          MTMS_E2E_CONTAINER_IMAGE: 'test-frontend:checked',
          MTMS_BACKEND_DIR: '/test/paired-backend',
          ...extra,
        },
      }),
    calls: async () =>
      (await readFile(log, 'utf8'))
        .trim()
        .split('\n')
        .map(
          (line) =>
            JSON.parse(line) as {
              args: string[];
              pid: number;
              cwd: string;
              browsers: string;
              image: string;
              backend: string;
            },
        ),
    log,
  };
}
describe('isolated browser suite runner', { timeout: 20000 }, () => {
  it('starts a distinct CLI for every spec and preserves the selected engine and HTTPS backend configuration', async () => {
    const state = await setup();
    await state.run(['firefox']);
    const calls = await state.calls();
    expect(calls.map((call) => call.args)).toEqual([
      ['test', 'tests/e2e/a.spec.ts', '--project=firefox', '--output=test-results/firefox/a'],
      ['test', 'tests/e2e/b.spec.ts', '--project=firefox', '--output=test-results/firefox/b'],
    ]);
    expect(new Set(calls.map((call) => call.pid)).size).toBe(2);
    for (const call of calls)
      expect(call).toMatchObject({
        cwd: state.root,
        browsers: '0',
        image: 'test-frontend:checked',
        backend: '/test/paired-backend',
      });
  });
  it('runs all three engines by default with separate processes and output directories', async () => {
    const state = await setup(['only.spec.ts']);
    await state.run();
    const calls = await state.calls();
    expect(calls.map((call) => call.args[2])).toEqual([
      '--project=chromium',
      '--project=firefox',
      '--project=webkit',
    ]);
    expect(new Set(calls.map((call) => call.pid)).size).toBe(3);
    expect(new Set(calls.map((call) => call.args[3])).size).toBe(3);
  });
  it('propagates a failed spec exit code and stops before another engine can hide the failure', async () => {
    const state = await setup();
    await expect(state.run([], { MTMS_RUNNER_FAIL: 'tests/e2e/b.spec.ts' })).rejects.toMatchObject({
      code: 7,
    });
    const calls = await state.calls();
    expect(calls).toHaveLength(2);
    expect(calls.every((call) => call.args.includes('--project=chromium'))).toBe(true);
  });
  it('fails instead of reporting a successful empty or invalid browser run', async () => {
    const state = await setup([]);
    await expect(state.run(['unsupported-browser'])).rejects.toMatchObject({ code: 2 });
    await expect(state.run(['chromium'])).rejects.toMatchObject({ code: 1 });
    await expect(readFile(state.log)).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
