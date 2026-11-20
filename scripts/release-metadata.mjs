import { readFile, writeFile } from 'node:fs/promises';
const contract = JSON.parse(
  await readFile(new URL('../docs/contracts/backend-contract.json', import.meta.url)),
);
const frontendRevision = process.env.FRONTEND_REVISION || 'working-tree';
const compatibility = JSON.parse(
  await readFile(new URL('../ops/frontend/compatibility.json', import.meta.url)),
);
if (!/^[a-f0-9]{40}$/.test(compatibility.backendRevision))
  throw new Error('A tested backend source revision is required.');
if (frontendRevision !== 'working-tree' && !/^[a-f0-9]{40}$/.test(frontendRevision))
  throw new Error('FRONTEND_REVISION must be a Git commit or working-tree.');
await writeFile(
  new URL('../dist/release.json', import.meta.url),
  JSON.stringify({
    frontendRevision,
    backendRevision: compatibility.backendRevision,
    contractSourceRevision: contract.commit,
    contractSha256: contract.sha256,
  }) + '\n',
);
