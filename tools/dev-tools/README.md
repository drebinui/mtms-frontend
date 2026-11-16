# Isolated development tools

This private Node package isolates compiler-API consumers from the frontend compiler.
The application typechecks with TypeScript 7.0.2. OpenAPI TypeScript 7.13.0 declares a
TypeScript `^5.x` peer and typescript-eslint 8.73.0 declares `>=4.8.4 <6.1.0`; this
package supplies TypeScript 5.9.3 for those tools only.

Install deterministically with `npm run setup:tools` from the repository root. Its
separate lockfile keeps all peer ranges valid without overrides. The root scripts
import the two small re-export modules here. No tooling dependency enters the browser
bundle, and no application/backend code belongs in this package.

When the tools support the current compiler, review their upgrades and remove this
isolation if it no longer serves a purpose. Check both dependency graphs with:

```bash
npm ls typescript
npm ls --prefix tools/dev-tools typescript openapi-typescript typescript-eslint
```
