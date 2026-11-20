import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const requested = process.argv.slice(2);
const projects = requested.length ? requested : ['chromium', 'firefox', 'webkit'];
if (projects.some((project) => !['chromium', 'firefox', 'webkit', 'chrome'].includes(project))) {
  console.error('Usage: node scripts/run-browser-suite.mjs [chromium|firefox|webkit|chrome ...]');
  process.exit(2);
}
const specs = readdirSync(new URL('../tests/e2e/', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.spec.ts'))
  .map((entry) => entry.name)
  .sort();
if (!specs.length) {
  console.error('No browser spec files found.');
  process.exit(1);
}
for (const project of projects) {
  for (const spec of specs) {
    // Each CLI owns a fresh backend/database/proxy. Test files must not consume
    // one another's real per-process authentication rate-limit windows.
    console.log(`Running ${project} / ${spec} with an isolated backend.`);
    const result = spawnSync(
      process.execPath,
      [
        cli,
        'test',
        `tests/e2e/${spec}`,
        `--project=${project}`,
        `--output=test-results/${project}/${spec.replace(/\.spec\.ts$/, '')}`,
      ],
      {
        cwd: root,
        stdio: 'inherit',
        env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '0' },
      },
    );
    if (result.error) console.error(`Could not start Playwright (${result.error.name}).`);
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}
