import { expect, it } from 'vitest';
import { spawn } from 'node:child_process';
import { access, chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

it('finishes owned HTTPS resource cleanup when an in-flight monitor observes shutdown', async () => {
  const root = await mkdtemp(join(tmpdir(), 'mtms-https-cleanup-'));
  const docker = join(root, 'docker');
  await writeFile(
    docker,
    `#!${process.execPath}
const fs = require('node:fs');
const path = require('node:path');
const state = process.env.MTMS_HARNESS_STATE;
const args = process.argv.slice(2);
const marker = (name) => path.join(state, name);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function main() {
  if (args[0] === 'inspect' && args[2] === '{{.State.Running}}') {
    fs.writeFileSync(marker('inspecting'), '');
    const deadline = Date.now() + 10000;
    while (!fs.existsSync(marker('removing-edge'))) {
      if (Date.now() > deadline) process.exit(2);
      await wait(10);
    }
    process.stdout.write('false\\nfalse\\n');
  } else if (args[0] === 'inspect') {
    process.stdout.write(args.at(-1).replace(/^mtms-release-e2e-/, '').replace(/-(edge|frontend)$/, '') + '\\n');
  } else if (args[0] === 'rm' && args.at(-1).endsWith('-edge')) {
    fs.writeFileSync(marker('removing-edge'), '');
    // Let the pending monitor finish before Docker finishes removing the edge.
    await wait(300);
  }
  fs.appendFileSync(marker('completed.jsonl'), JSON.stringify(args) + '\\n');
}
main().catch(() => process.exit(3));
`,
  );
  await chmod(docker, 0o755);
  const child = spawn(process.execPath, [resolve('scripts/e2e-frontend-container.mjs')], {
    env: {
      ...process.env,
      PATH: `${root}:${process.env.PATH}`,
      MTMS_HARNESS_STATE: root,
      MTMS_E2E_CONTAINER_IMAGE: 'test-frontend:checked',
      TMPDIR: root,
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (data: Buffer) => (stderr += data.toString()));
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(
    (done, fail) => {
      child.once('error', fail);
      child.once('close', (code, signal) => done({ code, signal }));
    },
  );
  try {
    const deadline = Date.now() + 12000;
    for (;;) {
      try {
        await access(join(root, 'inspecting'));
        break;
      } catch {
        if (Date.now() > deadline) throw new Error(`HTTPS monitor did not start: ${stderr}`);
        await delay(20);
      }
    }
    child.kill('SIGTERM');
    expect(await exited).toEqual({ code: 0, signal: null });
    expect(stderr).not.toContain('stopped before test cleanup');
    const calls = (await readFile(join(root, 'completed.jsonl'), 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as string[]);
    const prefix = calls.find((args) => args[0] === 'network' && args[1] === 'create')?.at(-1);
    expect(prefix).toMatch(/^mtms-release-e2e-/);
    expect(calls).toContainEqual(['rm', '--force', '--volumes', `${prefix}-edge`]);
    expect(calls).toContainEqual(['rm', '--force', '--volumes', `${prefix}-frontend`]);
    expect(calls).toContainEqual(['network', 'rm', prefix]);
    expect(calls).toContainEqual(['volume', 'rm', prefix]);
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await exited.catch(() => {});
    await rm(root, { recursive: true, force: true });
  }
}, 20000);
