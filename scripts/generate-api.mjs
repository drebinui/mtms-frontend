import { writeFile } from 'node:fs/promises';
import { generateContract, generatedUrl } from './api-contract.mjs';
await writeFile(generatedUrl, await generateContract());
console.log('Generated API types from the pinned backend contract.');
