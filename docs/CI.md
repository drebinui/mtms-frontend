# Frontend continuous integration

The frontend workflow checks changes, builds one production image and runs its
standalone smoke test before publishing it. Full HTTPS browser E2E runs are manual
and do not gate DEV image publication.
DEV installation remains an explicit server operation; CI has no SSH or DEV credentials.

## Triggers and checks

`.github/workflows/ci.yml` runs for pushes to `main`, pull requests targeting `main`
and manual dispatch. Ubuntu 24.04 runners use Node.js 24 and the committed npm locks,
including the separate `tools/dev-tools` package.

Push and pull-request runs do not start the browser matrix. Manual dispatch includes
a boolean `Run HTTPS browser E2E` input, disabled by default. Manual runs use a separate
concurrency group from pushes, so a long browser run does not queue a new DEV publication.

The checks job runs ESLint, Prettier, both TypeScript checks, OpenAPI provenance and
generation checks, all unit/component tests and the Vite production build. It builds
the `linux/amd64` Docker image once, with the source commit in OCI labels and
`/release.json`. The standalone image smoke test verifies non-root/read-only startup,
SPA deep links, missing assets, cache headers and retained chunks across replacement.

The image is saved as a short-lived workflow artifact and passed to publication on
successful `main` pushes. Browser E2E can be requested separately through manual dispatch.

## Run browser E2E manually

In GitHub, open **Actions → Frontend CI → Run workflow**, select the branch and enable
**Run HTTPS browser E2E**. The checks job builds and smoke-tests the image; Chromium,
Firefox and WebKit jobs each load that same artifact and install their browser.
Manual dispatch does not publish or deploy an image. The suite runner starts a
separate Playwright invocation for every spec file, each with a fresh disposable real
backend, database and HTTPS proxy. They use the backend revision in `ops/frontend/compatibility.json`,
compare its actual OpenAPI with the pinned snapshot and run all browser journeys.
Backend changes require deliberate review of the contract and compatibility pin;
this pipeline does not silently adopt the backend's latest branch.

Browser traffic passes through the actual production Caddy routing and frontend
container at `https://localhost:8443`. The backend issues Secure refresh cookies in
this mode. A temporary local CA is accepted only by the isolated test contexts;
public DEV checks must use the normal certificate chain. Synthetic database fixtures
are never pointed at DEV/PROD. Auth traces/videos remain disabled and retries remain
zero. Automatic push and pull-request checks receive no private backend key. Manual
browser acceptance requires the configured read-only key and a trusted repository branch.

The backend's real login limit is 10 requests per minute per client IP. Fast CI runs
must not share its in-memory limiter across unrelated spec files. File isolation keeps
normal login scenarios within their own budget and leaves the dedicated 401/429 test
intact. No limit overrides, synthetic client IPs, login retries or fixed delays are used.
Run full suites with `node scripts/run-browser-suite.mjs <browser>` (or the npm scripts).
Direct `npx playwright test <file> --project=<browser>` remains useful for one spec;
an unrestricted direct invocation shares one backend across all files and bypasses
the suite's isolation.

## Private backend checkout

The frontend repository secret `MTMS_BACKEND_READ_KEY` contains a dedicated Ed25519
deploy key registered on `drebinui/mtml-backend` with read-only access. Checkout uses
the key only for the pinned repository and does not persist Git credentials. The
workflow never receives a personal token or write access to backend source.

To rotate access, generate a new key, add its public half as a read-only backend deploy
key, replace the frontend Actions secret and remove the old deploy key after a passing
run. Keep the private half out of source files, logs and server deployment bundles.
See [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
and [checkout of private repositories](https://github.com/actions/checkout).

## Publication and version pairing

On successful `main` pushes, the publication job downloads the checked image; it does
not rebuild it. The job uses its scoped `GITHUB_TOKEN` with `packages: write` to publish:

- `ghcr.io/drebinui/mtms-frontend:sha-<full-commit>`;
- the same image under the mutable `:dev` channel;
- an immutable `FRONTEND_IMAGE=ghcr.io/drebinui/mtms-frontend@sha256:...` reference in
  the workflow summary.

Use the digest for installation and rollback. Verify the GHCR package is private and
the server's existing read credential can access it. Publication has no DEV server key
and does not restart services. Workflow concurrency serializes publication for each
branch. Publication depends only on the required checks job, including the image smoke
test. Manual browser results are independent of publication.

After one-time setup, `sudo mtms-deploy-frontend` resolves the `:dev` channel to a digest
and invokes the checked deployment procedure on the server. This is a manual command;
publishing the channel in CI does not execute it. See the deployment runbook for setup.

`/release.json` contains the frontend source revision, tested backend source revision,
contract-source revision and OpenAPI SHA-256. The original contract provenance remains
in `docs/contracts/backend-contract.json`; the tested deployment pair is independent.
The DEV installer compares the tested backend revision with the
running backend image's OCI revision, then records both image digests in its private
deployment backup. A different backend revision requires a reviewed compatibility
update and fresh checks before installation.

## Local equivalents

```bash
npm ci
npm run setup:tools
npm run lint
npm run format:check
npm run typecheck
npm run api:check
npm test -- --maxWorkers=1
npm run build
docker build --platform linux/amd64 --target runtime --tag mtms-frontend:ci .
npm run test:image
MTMS_E2E_CONTAINER_IMAGE=mtms-frontend:ci npm run test:e2e:all
```

The last command needs the adjacent backend checkout and installed dependencies.
On macOS 14, use the documented Linux WebKit server from the README. Exact historical
and branded-browser acceptance is tracked in [BROWSER-ACCEPTANCE.md](BROWSER-ACCEPTANCE.md).

If a browser job fails before startup, check Docker, ports 3010/8443, the image artifact
and backend checkout access. The harness removes only its own labelled containers,
networks and volumes. GitHub-hosted runners isolate each job's remaining resources.
See [Playwright CI](https://playwright.dev/docs/ci-intro) and
[Caddy SPA/proxy patterns](https://caddyserver.com/docs/caddyfile/patterns).
