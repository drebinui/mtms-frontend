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
