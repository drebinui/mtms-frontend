import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const cli = fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url));
for (const project of ['chromium', 'firefox', 'webkit']) {
  const result = spawnSync(
    process.execPath,
    [cli, 'test', `--project=${project}`, `--output=test-results/${project}`],
    {
      stdio: 'inherit',
      env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '0' },
    },
  );
  if (result.status !== 0) process.exit(result.status ?? 1);
}
