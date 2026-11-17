import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import openapiTS, { astToString } from '../tools/dev-tools/openapi.mjs';

export const contractUrl = new URL('../docs/contracts/backend-openapi.yaml', import.meta.url);
export const generatedUrl = new URL('../src/interfaces/generated/schema.d.ts', import.meta.url);
export async function generateContract() {
  const contract = await readFile(contractUrl);
  const manifest = JSON.parse(
    await readFile(new URL('../docs/contracts/backend-contract.json', import.meta.url), 'utf8'),
  );
  const digest = createHash('sha256').update(contract).digest('hex');
  if (digest !== manifest.sha256)
    throw new Error(
      'Pinned OpenAPI digest does not match provenance. Review the contract before regeneration.',
    );
  return astToString(await openapiTS(contractUrl));
}
