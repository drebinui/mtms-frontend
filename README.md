# MTMS Frontend

Increments 1–6: the application shell, browser authentication, location/carrier
catalogs, shipment drafts/details, leg planning, lifecycle actions, event history
and shipment realtime, user administration and profiles for the existing MTMS
backend. Increment 7 adds CI, a production image and the DEV deployment procedure;
see the [release report](docs/INCREMENT-7-REPORT.md) for acceptance status.

## Architecture

The source separates containers, presentation, services and server state. See the
[architecture checklist](docs/ARCHITECTURE-REFACTOR-PLAN.md) and
[refactor report](docs/ARCHITECTURE-REFACTOR-REPORT.md) for boundaries and verification.

## Requirements and installation

Use Node.js 24.15+ within the 24.x line and npm 11. Docker and the adjacent
`../mtms-backend` checkout are needed only for the isolated real-backend E2E suite.

```bash
npm ci
```

The application typechecks with **TypeScript 7.0.2**, installed as `typescript7`.
`typescript-eslint` and `openapi-typescript` need the JavaScript compiler API, which
TypeScript 7.0 does not provide, so the `typescript` name points to
`@typescript/typescript6`. `openapi-typescript` declares a `^5.x` peer; a narrow
`overrides` entry lets it use TypeScript 6, and `npm run api:check` verifies its output.
The `typecheck` script calls the TypeScript 7 compiler by path because both packages
provide a `tsc` binary. Remove the alias and override once both tools support
TypeScript 7.

## Local development

Start the existing LOCAL backend separately, following its own instructions. Its
default port is 3000; this frontend does not start or reconfigure that environment.

```bash
cp .env.example .env.local
npm run dev
```

Open `http://localhost:5173`. If needed, set the **server-only**
`MTMS_BACKEND_TARGET` in `.env.local` to the running LOCAL backend. Use one consistent
browser hostname. Vite preserves `/api/v1` and `/socket.io`, preserves the browser Host,
and proxies WebSocket upgrades and polling. Browser API URLs remain relative to the
application origin; no CORS or backend changes are needed.

Browser configuration is public. Never place credentials in a `VITE_*` variable.
The source tree contains no configured database URLs, real accounts or API secrets.

## Delivered behavior

- Shipment detail includes a full route, paginated legs/history, ROAD/AIR leg forms,
  compatible carrier assignment and explicit lifecycle commands with cancellation
  confirmation. Each leg saves independently. UTC date entry previews the chosen
  display zone; backend route rules remain authoritative.
- Responsive Ant Design light theme, login/company signup and authenticated workspace.
- English by default, with German, Spanish and Russian; Ant Design and date locales
  follow the selected language. Display time zone is independent, initially UTC.
- Login, atomic new-company signup, refresh restoration, read-only `/users/me`, logout,
  protected routing, safe internal return URLs, forbidden/not-found/error views.
- Identity and capabilities reflect the current API user. Organization IDs are shown
  truthfully because the backend has no organization details/directory endpoint.
- Access tokens stay in memory. Backend-owned HttpOnly refresh cookies rotate under
  an origin-wide native Web Lock. IndexedDB commits coordination metadata before the next
  lock owner reads it; BroadcastChannel/storage events notify other tabs.
- Account/role/logout boundaries clear protected query data and reject late responses.
  HTTP auth replay is limited to one definitive 401; ambiguous writes are not retried.
- `/locations` and `/carriers` have server pagination, supported URL filters, private
  creation forms, shared/organization visibility and read-only customer access.
  TanStack Query caches these lists in memory and invalidates affected lists after creation.
- Reusable paginated location/carrier selectors support shipment and leg forms,
  including records beyond the first hundred and explicit fallback for unresolved IDs.
  Global administrators select a known organization ID; no organization directory API exists.
- `/shipments` has server pagination and exact reference/status URL filters.
  Staff can create drafts at `/shipments/new` and edit permitted metadata at
  `/shipments/:id`; customers have read-only lists/details. Metadata PATCH sends only
  changed fields and uses `null` to clear descriptions. Lifecycle commands are explicit.
- Shipment forms preserve unsaved input on refetch and report detected remote changes.
  Location names use bounded catalog data and authorized cached pages, with an ID
  fallback when unresolved. Dates use the selected display time zone.
- `/users/me` runs after startup session restoration and when a hidden tab becomes
  visible. Ordinary window focus and HTTP 403 do not trigger identity requests.
- An open shipment has an acknowledged Socket.IO subscription, scoped REST resync
  on four events, token reauthentication and a connection indicator. Transport failure
  retains manual REST refresh and bounded reconnect attempts. Lists refresh on tab
  return or manually; they have no organization-wide live subscription.
- `/users` provides paginated user administration with exact email and role filters.
  Company administrators create permitted roles in their own organization; global
  administrators must explicitly supply the target organization UUID for creation.
  Dispatcher/customer accounts have no user administration. Organization discovery
  remains a backend dependency; the UI does not infer an organization directory.
- `/profile` shows the current session identity and logout for every role. Opening
  it does not add a `/users/me` request. Creation passwords stay in transient form
  state and requests, outside TanStack Query's query and mutation caches.
- Release tooling builds one non-root production image, runs its standalone smoke test
  in CI and publishes the checked artifact to GHCR. Full HTTPS browser E2E is available
  through manual dispatch with **Run HTTPS browser E2E** enabled. The DEV installer verifies the
  backend revision, saves configuration and restores the previous frontend/proxy
  on failure. A persistent volume retains hashed assets for open tabs.
  After one-time server setup, `sudo mtms-deploy-frontend` installs the latest checked
  DEV image without manually copying its digest; see the deployment runbook.

## Session recovery

HTTPS (or localhost), Web Locks and usable browser storage are required. Native locks
are supported by the declared browser baselines, including Safari 15.4. A missing
capability shows a translated recovery view rather than performing uncoordinated
cookie operations. Notification fallback uses non-sensitive storage events.

The browser persists only language/time-zone preferences and non-sensitive session
coordination metadata (including its IndexedDB record and localStorage notification
hint). Credentials and protected query results are never persisted.

A request that might have rotated a cookie must not be retried automatically when
its outcome is unknown. An in-flight marker survives page/tab loss. An orphaned marker
blocks silent restoration and new cookie-changing actions. The UI explains the safe
recovery procedure: close all MTMS tabs and clear this site's cookies/site data, then
sign in again. This clears browser credentials; it does not claim server-side revocation
of an unreachable session. A failed logout clears local protected data immediately and
is reported as unconfirmed rather than successful server revocation.

## API contract

The reviewed OpenAPI 3.1 snapshot and backend commit/SHA-256 provenance are in
`docs/contracts/`. `src/interfaces/generated/schema.d.ts` is generated, not hand-maintained.

```bash
npm run api:generate
npm run api:check
npm run test:image # after building/tagging mtms-frontend:ci
MTMS_OPENAPI_PATH=../mtms-backend/docs/openapi.yaml npm run api:check
```

The ordinary check works without a sibling backend checkout. Supplying
`MTMS_OPENAPI_PATH` additionally detects upstream contract drift. Updating the contract
requires review of the snapshot, provenance and generated changes together. Generation
never writes to the backend repository.

## Verification

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run api:check
npm audit
```

Vitest/Testing Library cover forms, translation parity, permissions, error handling,
redirects, protected HTTP replay, session races, browser coordination failure modes,
catalog/shipment forms, URL pagination/filters, cache clearing, minimal metadata
patches, concurrent refetch/drafts, paginated reference selection, full route loading,
leg commands, completion gates, UTC/DST dates, event metadata, tenant-scoped user
administration, explicit global creation ownership and read-only profiles.
TypeScript checks the application, tests and Node configuration separately.
Operational deployment tests live in `tests/ops` and use the Node TypeScript project.

For production-preview browser tests:

```bash
npm run test:browsers:install
npm run build
npm run test:e2e
npm run test:e2e:all
```

`test:e2e` runs Chromium; `test:e2e:all` runs Chromium, Firefox and WebKit sequentially.
Set `MTMS_E2E_CONTAINER_IMAGE=mtms-frontend:ci` to run against the production image and
the real Caddy HTTPS proxy rather than Vite preview. This mode uses Secure cookies
and loopback port 8443. See [CI](docs/CI.md) and [DEV deployment](docs/DEPLOYMENT.md).
Each spec file in each engine gets a fresh real backend process and disposable PostgreSQL 18 container,
so the backend's actual per-process auth rate limits remain active. Existing backend
source/dependencies are loaded read-only through its installed `tsx`; set
`MTMS_BACKEND_DIR` if that checkout is elsewhere. No `.env` from the backend is loaded,
no backend build is written, and no configured LOCAL/DEV/PROD database is used.

Use `node scripts/run-browser-suite.mjs firefox` (or `webkit`/`chromium`) for a complete
single-engine suite. Its separate invocations prevent earlier files from exhausting
the real login limit for later ones. For a focused test, invoke Playwright directly
with an explicit spec file and project.

The harness creates only its own uniquely named/labelled loopback-only container,
applies the existing auth, reference and shipment migrations there, and removes that container on shutdown.
Fixtures are synthetic identities for four roles, two organizations and more than
100 records per reference catalog and in the company user directory, shared and
foreign-organization records, and shipment drafts/a completed shipment. Browser tests exercise ROAD → AIR → ROAD
through completion, carrier assignment/clearing, UTC dates during DST changes,
server route rules, partial saves and paginated legs/events. Docker access
and free loopback ports 3010/4173 are required. Browser binaries are installed under
this project's ignored `node_modules`; no global browser installation is needed.
Auth traces/videos/automatic screenshots are disabled to avoid credential capture;
explicit visual QA images use only blank forms and synthetic fixture identities.

## Browser compatibility

Targets: Chrome 100+, Edge 100+, Firefox 100+, Safari 15.4+, Opera 86+.
Vite sets explicit JavaScript **and CSS** targets for the matching Chromium/Firefox/
Safari baselines and retains its module-preload fallback. Avoid adding newer runtime
or CSS features without checking all five targets; transpilation alone is insufficient.

Playwright engine runs are not certification of historical branded browser versions.
The macOS 14 WebKit build is frozen and cannot initialize with this controller.
WebKit verification instead uses the matching Linux browser; those passing tests
are not evidence for branded current Safari or Safari 15.4.
Exact-baseline and branded Edge/Opera testing, plus deployment HTTPS-cookie/proxy
acceptance, remain separately tracked in `docs/INCREMENT-1-REPORT.md`.

## WebKit on macOS 14

Playwright 1.65 cannot create a page with its frozen macOS 14 WebKit binary
(`Page.overrideSetting: PushAPIEnabled`). Use a supported OS or a matching Linux
Playwright server. Keep the current test library rather than patching its internals.
For a local Docker server, run this from the frontend checkout in another terminal:

```bash
docker run --rm --init --name mtms-webkit-qa \
  --publish 127.0.0.1:3015:3000 \
  --mount "type=bind,src=$(pwd)/node_modules,dst=/app/node_modules,readonly" \
  --env PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
  mcr.microsoft.com/playwright:v1.65.1-noble \
  node /app/node_modules/playwright/cli.js run-server --host 0.0.0.0 --port 3000
```

Then run `MTMS_WEBKIT_WS_ENDPOINT=ws://127.0.0.1:3015/ npm run test:e2e:all`.
The WebKit project forwards loopback traffic through Playwright to the same local
frontend/API origin. Stop that QA container with Ctrl+C when finished. It is a testing
service, not a frontend or backend deployment. Other supported hosts can run the
ordinary local WebKit project without the endpoint setting.

See [Playwright's supported Docker/remote workflow](https://playwright.dev/docs/docker)
and [the macOS 14 protocol issue](https://github.com/microsoft/playwright/issues/42964).

## Structure and scope

`src/app` composes routing, providers and initialization. Containers orchestrate
screens; components render application views through props. Services own transport,
endpoint operations and session coordination. Queries own QueryClient configuration
and keys; hooks contain other React logic. Interfaces hold shared/generated types;
constants hold named paths, limits, timings and preferences. Shared retains dates,
localization, navigation, permissions, theme and universal UI. Utils contains general
helpers. `src/realtime` owns the open-shipment connection and event batching;
query synchronization remains in `src/queries`.

Presentation does not access session/query state or call services. Shared controls
receive values and callbacks from preference containers. Services remain independent
of React and QueryClient; lint checks enforce those import boundaries. The
`createHttpClient(session)` factory supplies authenticated transport to the location,
carrier, shipment, leg and user services. Services are constructed in `main.tsx` and injected through an
application provider. Auth uses public transport with explicit Bearer authorization
for `/users/me`.

See [Increment 7 report](docs/INCREMENT-7-REPORT.md),
[Increment 6 report](docs/INCREMENT-6-REPORT.md),
[Increment 5 report](docs/INCREMENT-5-REPORT.md),
[Increment 4 report](docs/INCREMENT-4-REPORT.md),
[Increment 3 report](docs/INCREMENT-3-REPORT.md),
[Increment 2 report](docs/INCREMENT-2-REPORT.md),
[Increment 1 report](docs/INCREMENT-1-REPORT.md),
[Increment 0 blueprint](docs/INCREMENT-0-AUDIT.md),
[frontend plan](docs/FRONTEND-PLAN.md),
[implementation roadmap](docs/MTMS-FRONTEND-IMPLEMENTATION-PLAN.md) and
[repository instructions](AGENTS.md).

Increment 8, backend extensions and PROD deployment require separate approval.
