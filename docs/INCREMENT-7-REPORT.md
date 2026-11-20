# Increment 7 — Verification and DEV deployment

Date: 2026-11-20.

Status: release tooling implemented and retained locally in the Git index at the user's
request. Commit/push, CI image publication and public DEV deployment are deferred.
Exact historical/branded browser acceptance remains separately pending.

## Delivered release tooling

The frontend has a GitHub Actions workflow for `main` pushes, pull requests and manual
runs. It checks formatting, lint, TypeScript, contract provenance/generated types, all
unit/component/operational tests and the production build. One image is passed through
standalone container checks and the complete Chromium/Firefox/WebKit HTTPS suite before
publication. The publication job loads that tested artifact rather than rebuilding it.
CI does not receive DEV SSH credentials and does not deploy automatically.

The multi-stage Dockerfile pins the existing official Node and Caddy base images by
digest. Runtime serves only compiled public files as UID/GID 10001 on internal port
8080, with a read-only root and dropped capabilities in Compose. HTML/release metadata
require revalidation, successful hashed assets have immutable caching and missing
JavaScript returns 404. A named asset volume keeps chunks available to old tabs across
releases and rollbacks. API/socket paths bypass SPA handling, and the edge normalizes
API cache headers to `no-store` after upstream response headers.

The frontend Compose overlay attaches to the existing DEV proxy network. The API
domain remains available, while `dev.mtmls.online` uses same-origin API and Socket.IO
routing without changing backend source, authentication or browser dependencies.
The installer validates an immutable frontend reference and the installed backend,
takes the existing deployment lock, saves private configuration, starts only frontend
and reloads the existing Caddy. Failed installation restores prior frontend/proxy state
without database migrations, data deletion or backend restarts.

`docs/CI.md`, `docs/DEPLOYMENT.md` and `docs/BROWSER-ACCEPTANCE.md` describe publication,
version pairing, initial installation, updates, supplementary configuration backups,
rollback, open-tab asset retention, diagnostics and browser acceptance.

## Tested backend pairing

DEV DNS resolves both names to the existing Hetzner server. Its installed backend is:

```text
ghcr.io/drebinui/mtml-backend@sha256:7ea80d042a51b48cb50686c7d44ac16f59868664d337d149227a98c329781907
source: efbc252aeeb496a1cfd98d8032f0226f7d9f0bb8
```

The source revision was matched to the installed digest in successful backend CI run
`43765990488`. Its OpenAPI SHA-256 matches the frontend's existing pinned snapshot.
`ops/frontend/compatibility.json` records this tested backend source revision, while
the original contract audit provenance remains unchanged. `/release.json` records both
source revisions and the contract SHA-256. Local HTTPS tests load a temporary read-only
export of this exact backend revision, using its existing installed dependencies.

A dedicated read-only backend deploy key was configured for frontend CI (key ID
`170554653`); the private half was encrypted into Actions secret `MTMS_BACKEND_READ_KEY`
and its temporary local copy was removed. No personal GitHub token is stored in CI,
source, Docker contexts or deployment bundles. Backend tracked/source files are unchanged.

## Local verification

- All 257 tests passed in 24 files, including five new deployment tests for privilege,
  digest/lock checks, revision mismatches, successful isolated frontend updates and
  recovery from failed first/existing deployments.
- TypeScript, ESLint, Prettier, actionlint, ShellCheck and production image build passed.
- Standalone container smoke checks passed, including non-root/read-only startup,
  missing files, cache behavior, favicon and retained assets after container replacement.
- Both new HTTPS browser delivery tests passed with the deployed backend revision:
  SPA deep links, immutable assets, non-HTML API errors, metadata pairing, a secure
  browser context and same-/foreign-origin Socket.IO polling.
- The dedicated DEV company-pilot CLI passed against the isolated production HTTPS
  stack, exercising signup, shared-cookie tabs, user provisioning, two organizations,
  references, shipment/leg creation, carrier assignment, realtime convergence,
  customer permissions, lifecycle completion and logout. The HTTPS harness trusts
  only the explicitly assigned test Caddy peer, matching the production proxy model.
- The frontend Compose overlay validates against the existing backend DEV files using
  synthetic values. Application runtime source and dependency locks are unchanged.
- Installed branded Google Chrome 157.0.8103.79: all 27 full-suite browser journeys
  passed through the production HTTPS proxy. The separate pilot CLI case is checked
  once in the Chromium project and is intentionally skipped by this optional project.

Full CI engine and public DEV results are recorded after those runs complete. The
public DEV smoke script uses ordinary actions in dedicated pilot organizations; the
destructive fixture harness remains restricted to LOCAL/CI temporary databases.

The full local Firefox run reached 15 passing cases before the fixture became
unavailable. It ended with seven failures (navigation/response timeouts followed by
connection refusal), four serial cases not run and two intentional skips. macOS power
logs confirm prolonged sleep/wake periods during the run, and the fixture monitor
reported a stopped container. This is not passing full Firefox acceptance; a fresh
uninterrupted Linux CI run is required. The installed API's public HTTPS readiness
was checked independently and remained healthy. No public frontend deployment was made.

The temporary WebKit server was stopped. No owned QA containers remained after cleanup.

## Remaining acceptance

### Manual browser acceptance follow-up on 2026-11-21

For the current DEV stage, automatic CI retains ESLint, Prettier, TypeScript, OpenAPI
checks, all Vitest tests, the production build and `test:image`. Publication on `main`
pushes depends only on the checks job and publishes the exact smoke-tested artifact.

Full Chromium/Firefox/WebKit HTTPS E2E is available through **Actions → Frontend CI →
Run workflow → Run HTTPS browser E2E**. The input defaults to false, and automatic push
or pull-request events never run the browser matrix. Manual dispatch builds its own
checked artifact for the matrix and does not publish or deploy. Separate concurrency
groups keep manual browser runs from delaying push-triggered publication.

This supersedes the earlier requirement for all three browser jobs before DEV
publication. Full browser acceptance remains available manually; the reported Chromium
`ERR_NETWORK_CHANGED` during isolated network startup still requires separate diagnosis.
Browser runtime code, dependencies and compatibility targets are unchanged.

Validation: actionlint 1.7.12, TypeScript, ESLint, Prettier and `git diff --check`
passed. Changes are limited to workflow configuration and documentation. Browser E2E
was not launched for this configuration change; its manual invocation is documented
above. No commit, push, image publication or DEV deployment was performed.

### CI authentication isolation follow-up on 2026-11-21

Fast CI runs exposed shared authentication throttling: the unchanged backend allows
10 login requests per minute per client IP, while one backend process had served all
seven spec files in an engine. Firefox/WebKit failures reported real 429 responses
in shipment setup. The authentication helper in `real-auth.spec.ts` had checked only
the rendered identity, so unsuccessful logins could instead surface as email timeouts.

`scripts/run-browser-suite.mjs` now launches each spec/project in a separate Playwright
process, with fresh backend/database/proxy services and separate result directories.
The CI matrix and all full-suite npm commands use this runner. It propagates failures
and rejects empty/invalid runs; it does not retry failures, raise limits, spoof client
IPs or insert login delays. Within-file serial authentication and the explicit 401/429
acceptance case remain intact. Successful-login setup now asserts HTTP 200 immediately;
the intentional invalid-credentials setup asserts 401.

The repeated HTTPS runs also exposed a shutdown race: an in-flight container monitor
could observe normal removal, exit early and leave the proxy on port 8443. Cleanup
now shares one completion promise, and the monitor ignores inspections that complete
during shutdown. A deterministic subprocess test reproduces that ordering and verifies
removal of both owned containers, the network and the volume before a successful exit.

Firefox also exposed a timing-dependent realtime assertion: the browser counted two
detail reads instead of exactly one. Paired notifications can be delivered/processed
in separate 100 ms coalescing windows. Exact single-batch counts remain covered by
the existing controlled-timer unit tests; the real-browser journey asserts convergence
for all four events, preserved editor drafts and history, without an unconditional
single-request assumption across real transport/timer scheduling.

The runner/operational checks passed all 13 targeted tests. The full Vitest suite
passed 265 tests; the additional shutdown regression passed separately. TypeScript,
lint, formatting and actionlint passed. Final per-spec production HTTPS acceptance:
Chromium 28 passed; Firefox 26 passed / 2 intentional skips; WebKit 26 passed /
2 intentional skips. Firefox checks resumed with isolated spec invocations after
the cleanup and realtime assertion fixes. All seven spec result records in each
engine report success. Chromium/Firefox ran locally; WebKit used the official
Playwright 1.65.1 Linux browser server. The real 401/429 case passed in every engine.
Backend and browser application source are unchanged. These are local checks;
the updated GitHub Actions workflow still requires the operator's commit/push.

### Server command follow-up on 2026-11-21

`ops/frontend/mtms-deploy-frontend.sh` adds the requested zero-argument command
`sudo mtms-deploy-frontend`. It resolves the successful CI `:dev` channel once,
validates its digest and delegates to the existing installer. Registry errors and
invalid digests leave the deployment intact; compatibility, locking and rollback
remain owned by the installer. The server uses the installed backend's Node binary
for JSON parsing without host Node.js/jq dependencies.

`setup-command.sh` installs root-owned tools under `/usr/local/lib/mtms-frontend`
and the command under `/usr/local/sbin`. It registers the command without running
an application deployment. Future deployment-tool/template changes require another
reviewed setup; application updates require only the server command after successful CI.

The nine focused operational tests, TypeScript, lint, formatting, ShellCheck and
actionlint checks passed. One-time setup also passed in a disposable Linux container,
including exact file copies and root ownership with mode 750 for the command.
The tested setup bundle was staged at
`/opt/mtms-dev/releases/frontend-command.mtmgAr` and its five file checksums verified.
The operator completed setup with interactive sudo. The installed command's root
ownership, mode 750 and expected size were verified; all three installed service files
match the tested bundle. The server command is available. No application deployment
was initiated as part of command installation.

Public deployment requires an operator's interactive sudo authentication. SSH access
works after the user unlocks the existing key in their local agent. A later approved
deployment requires staging the reviewed installer and immutable checked image before
the operator runs the sudo command. Passwords are never requested in chat.

An automatic approval review rejected the requested commit/push to `main` because
implementation authorization alone did not cover that branch/history mutation and
the resulting image publication. The user subsequently requested that the changes
remain local. No commit, push or alternate publication path was attempted after that
rejection; publication and deployment require a later explicit instruction.

Exact Chrome/Edge/Firefox 100, Safari 15.4 and Opera 86, plus additional current branded
browser checks, require matching browser/OS environments or an approved browser service.
Passing Playwright engines do not certify these historical versions. No new browser
runtime API or application dependency was introduced; existing Vite JS/CSS targets remain.

Organization discovery and other backend P1 gaps retain their earlier scope. A company
DEV pilot does not claim a complete global-administrator organization directory.

The existing Zod annotation and large-chunk build warnings remain. The main application
chunk is approximately 1,088.5 kB minified / 350.8 kB gzip. No unrelated bundle changes
or PROD deployment are included.
