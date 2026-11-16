import { readFile } from 'node:fs/promises';
import { generateContract, generatedUrl, contractUrl } from './api-contract.mjs';
const generated = await generateContract();
if (generated !== (await readFile(generatedUrl, 'utf8'))) {
  throw new Error('Generated API types have drifted. Run npm run api:generate and review changes.');
}
const suppliedPath = process.env.MTMS_OPENAPI_PATH;
if (suppliedPath) {
  const [supplied, pinned] = await Promise.all([readFile(suppliedPath), readFile(contractUrl)]);
  if (!supplied.equals(pinned))
    throw new Error('Supplied backend OpenAPI differs from the pinned frontend snapshot.');
}
console.log(
  'API provenance and generated types match' +
    (suppliedPath ? '; supplied backend contract matches.' : '.'),
);
