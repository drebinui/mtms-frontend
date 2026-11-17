# MTMS frontend — Increment 0 audit and UX blueprint

Date: 2026-11-16. Status: Increment 0 deliverable; architecture and visual proposals
are ready for review. This document does not authorize or implement Increment 1.

Architecture note (2026-11-17): directory layouts and paths below describe the original
proposal/delivery. The approved replacement architecture is documented in
[ARCHITECTURE-REFACTOR-PLAN.md](ARCHITECTURE-REFACTOR-PLAN.md). The migration was approved on 2026-11-17 and implemented; see
[the refactor report](ARCHITECTURE-REFACTOR-REPORT.md). Historical verification results
below describe the original delivery.

## 1. Scope, evidence and outcome

Reviewed the frontend `AGENTS.md`, `README.md`, `FRONTEND-PLAN.md` and
`MTMS-FRONTEND-IMPLEMENTATION-PLAN.md`; the adjacent backend's instructions,
OpenAPI, authentication/authorization, business routes, schemas and services,
route validation, Socket.IO, focused module documentation, tests, and deployment
and CI documentation. Tests were inspected, not executed.

Backend contract baseline:

- Repository: `../mtms-backend`.
- Commit: `7a23a14953f1bc2713ef5121ec9dd8bc19958ac3`.
- Contract: `../mtms-backend/docs/openapi.yaml`, OpenAPI 3.1.0, API version 1.0.0.
- SHA-256: `36b00bf40d5cd997ef0dc65e83a45e13b4495c88d3d777d6128b9a82b321c7e8`.
- Working tree: no tracked changes reported; `docs/FRONTEND-PLAN.md` was already
  untracked in the backend. It was not created or changed by this audit.
- Frontend starting point: documentation only, no application or package manifest.
- Available local tools: Node.js 24.22.3 and npm 11.19.1. Neither was installed here.

**Outcome:** company-scoped shell and session implementation can proceed after
approval. No missing business endpoint blocks Increment 1. Same-origin connectivity,
correct session coordination, dependency resolution and actual browser verification
are its engineering prerequisites. Full global-administrator UX has an organization
discovery dependency; later data screens have reference-label limitations.

No React project, package manifest, dependency installation, generated DTOs, backend
changes, migrations, running services or deployment were produced in Increment 0.

## 2. Requirement precedence and discrepancies

Use the user's increment boundary, frontend `AGENTS.md`, and the confirmed roadmap
decisions. The older frontend plan contains proposals that are now superseded:

| Item | Resolution for this frontend |
| --- | --- |
| Earlier Russian-first proposal | English default; en/de/es/ru all required; no automatic browser-language override of the default |
| Earlier proposed stack/repository | Separate repository and specified React/TypeScript/Vite/Ant Design stack are already confirmed |
| Theme/time zone | Propose light corporate theme and explicit display zone; details below remain reviewable proposals |
| Backend instructions describe infrastructure-only status | Actual OpenAPI and code implement the operational domain; do not plan from that stale status paragraph |
| `AUTH.md` says trust proxy disabled | `src/app.ts` accepts an explicit `TRUST_PROXY_IPS` allowlist; existing HTTPS deployment config uses it |
| Old shipment prose says sockets are absent | `src/websocket/shipment-sockets.ts` implements the four documented events |
| Overall status described as derived | Shipment status is changed explicitly, not recalculated after a leg update |
| `ERRORS.md` table omits 429 | Auth routes and OpenAPI specify `TOO_MANY_REQUESTS` and `Retry-After` |
| Frontend plan contains backend-relative links | Many links such as `openapi.yaml`/`AUTH.md` do not resolve inside the frontend repository; use the pinned adjacent contract, not an assumed local file |

No critical mismatch between the 21 documented domain/auth HTTP operations and their
routes was identified in this static review. OpenAPI does not encode every Zod
refinement or lifecycle rule: generated DTOs alone are not runtime validation.
For example, trimmed non-empty names, password whitespace rules, paired date order,
and carrier/route constraints also require the focused schemas/services.

## 3. Screen/action to API coverage

All paths in this table are relative to `/api/v1`. No proposed gap endpoint is
available merely because it appears in this report.

| Screen/action | Existing operation and result | Increment / limitation |
| --- | --- | --- |
| Login | `POST /auth/login` → 200 `data.{accessToken,tokenType,expiresIn,user}` | 1; JSON, rate-limited |
| Company signup | `POST /auth/signup` → 201 session plus `data.organization` | 1; creates new company and first `admin`, no company/role picker |
| Reload/session refresh | `POST /auth/refresh` with `{}` → 200 session | 1; rotating HttpOnly cookie, serialized across tabs |
| Logout | `POST /auth/logout` with `{}` → 204, no JSON | 1; revokes current family, not all devices |
| Current identity | `GET /users/me` → `data.user` | 1; read-only, no organization name |
| Shipment list | `GET /shipments` → `data.{shipments,pagination}` | 3; exact reference/status filters |
| New shipment | `POST /shipments` → 201 `data.shipment` | 3; reference, endpoints, optional description; server sets DRAFT |
| Shipment details | `GET /shipments/{id}` → `data.shipment` | 3 |
| Metadata/status action | `PATCH /shipments/{id}` → `data.shipment` | 3/4; explicit status, minimal allowed payload |
| Route/legs | `GET /shipments/{shipmentId}/legs` → `data.{legs,pagination}` | 4; load every page before completeness checks |
| Add leg | `POST /shipments/{shipmentId}/legs` → 201 `data.leg` | 4; creates PENDING, separate from shipment transaction |
| Leg editor | `GET /legs/{id}`, `PATCH /legs/{id}` → `data.leg` | 4; carrier, dates, endpoints, sequence, allowed status |
| Annotated leg command | `POST /legs/{id}/events` → 201 `data.event` | 4; only status/carrier commands, optional description; not arbitrary comments |
| Shipment history | `GET /shipments/{id}/events` → `data.{events,pagination}` | 4; oldest first, not a complete metadata audit log |
| Location catalog/create | `GET /locations`, `POST /locations` → collection/`data.location` | 2; no ID lookup, name search, update or delete |
| Carrier catalog/create | `GET /carriers`, `POST /carriers` → collection/`data.carrier` | 2; no ID lookup, name search, update or delete |
| Users list/create | `GET /users`, `POST /users` → collection/`data.user` | 6; admin/super_admin only, no edit/deactivate/invite |
| Shipment updates | Socket.IO subscribe/unsubscribe and four notifications | 5; separate protocol, not generated by HTTP OpenAPI |
| Organization selector/name | No list/details HTTP operation | Backend dependency; never infer a complete directory from users/shipments |

### Supported filters and ordering

Every paginated collection accepts `page` (1–1,000,000, default 1) and `pageSize`
(1–100, default 20). Unknown/repeated query parameters are rejected. Do not add UI
controls for arbitrary search, sort, date ranges or unsupported fields.
Each page is internally consistent; multiple page requests are not one snapshot under
concurrent writes. Client route-completeness hints remain advisory.

| Collection | Additional filters | Order |
| --- | --- | --- |
| Shipments | `status`, exact case-sensitive `referenceNumber` | createdAt DESC, id DESC |
| Locations | `type`, `countryCode`, exact case-insensitive `city`, `iataCode`; codes normalized uppercase | createdAt DESC, id DESC |
| Carriers | `transportMode` | createdAt DESC, id DESC |
| Users | `role`, exact case-insensitive normalized `email` | createdAt DESC, id DESC |
| Shipment legs | `status`, `transportMode` | Numeric sequence ASC |
| Shipment events | `eventType`, `shipmentLegId` | createdAt ASC, id ASC |

Only `super_admin` may supply `organizationId` to shipment/location/carrier
collections; omission means all organizations for reads and the actor's organization
for creation. Selected reference lists include shared records. Company-scoped roles
must omit this parameter on those strict endpoints. User management separately accepts
the company admin's own organization ID; prefer omitting it there too.

### Permissions that shape the interface

| Capability | super_admin | admin | dispatcher | customer |
| --- | --- | --- | --- | --- |
| Shipment/leg/history read | All companies | Own company | Own company | All shipments in own company |
| Shipment/leg mutation | All companies | Own company | Own company | No |
| Reference read | All or selected company + shared | Own + shared | Own + shared | Own + shared |
| Private reference create | Explicit selected owner in UI | Own company | Own company | No |
| User list/create | All companies/all roles | Own company; admin/dispatcher/customer | No | No |
| Create shared references | No endpoint | No endpoint | No endpoint | No endpoint |

Backend authorization is authoritative. A customer is not restricted to personally
assigned shipments: there is no such relationship. Global creation must choose a
concrete authorized organization; do not silently use a home organization or create
while the UI is in all-organizations mode. Pickers for an existing shipment use its
actual owner. Missing and foreign resources intentionally share a 404 response.

### Lifecycle and form constraints

- Shipment: DRAFT → PLANNED → IN_PROGRESS → COMPLETED. Leg: PENDING → READY →
  IN_PROGRESS → COMPLETED. Both can cancel from a non-terminal state; no undo.
- Planning needs at least one non-cancelled leg, matching outer endpoints, connected
  consecutive legs and non-decreasing known planned instants in numeric order.
  Missing dates and sequence gaps are allowed; missing dates do not reset chronology.
- PLANNED/IN_PROGRESS route edits must preserve validity in each transaction.
  Offer explicit sequence editing in DRAFT, not arbitrary post-planning drag/reorder.
  Cancelled legs still reserve their sequence numbers.
- Completion requires at least one non-cancelled leg and all such legs COMPLETED.
  No automatic parent status change or cancellation cascade exists.
- A terminal parent blocks every leg write, but shipment metadata can still be edited.
  A terminal leg alone does not freeze its metadata while its parent is open.
- Carrier mode must match ROAD/AIR and references must be shared or owned by the
  shipment's company. Carrier and actual dates are not mandatory for readiness or
  completion. AIR endpoints are not required to have AIRPORT type by this API.
- Actual timestamps are entered explicitly; status buttons must not manufacture them.
  Actual chronology is checked within a leg, not across all legs.
- A repeated-status PATCH can succeed; an unchanged status/carrier event command
  returns 422. Submit one mutation path per user action, never PATCH plus command.
- Null clears nullable fields; omission preserves values. Build PATCH inputs explicitly.
  No DELETE endpoints exist to roll back a multi-request creation wizard.
- History has SHIPMENT_CREATED, SHIPMENT_STATUS_CHANGED, LEG_CREATED,
  LEG_STATUS_CHANGED and CARRIER_ASSIGNED. Actor IDs may be unresolved; do not call
  administrator-only user APIs from dispatcher/customer views to resolve them.

Evidence: backend `docs/openapi.yaml`; `src/modules/{auth,users,shipments,
shipment-legs,locations,carriers}`; `src/modules/shipments/route-validation.ts`;
`tests/integration/{shipments,shipment-legs,users,locations,carriers}.test.ts` and
`tests/unit/route-validation.test.ts`. These are repository paths, not browser imports.

## 4. Missing information and dependency backlog

| Priority / timing | Gap or unknown | Proposed handling |
| --- | --- | --- |
| P0 / Increment 1 | Actual LOCAL backend address/port and healthy isolated test services | Default config is port 3000; use server-only Vite proxy setting, document actual operator override; do not read/publish secret env files |
| P0 / Increment 1 | Same-origin browser session path | Frontend-owned LOCAL proxy preserves Host, `/api/v1` and `/socket.io`; production proxy work is separate and later |
| P0 / Increment 1 | Cross-tab refresh/session lifecycle | Web Locks + session notifications, tested against real cookies; no per-tab-only mutex |
| P0 / verification | Old browser/OS environments available? | Required baseline tests need archived/hosted browsers and Safari-compatible OS; latest Playwright engines are not baseline evidence |
| P1 / before full global-admin UX | No organization directory/details | Show truthful organization UUID in shell; defer cross-company picker and creation context, not fake organization options |
| P1 / catalogs/shipments | No authorized lookup by reference IDs or embedded labels | Paged pickers and scoped loaded-label cache for pilot, explicit UUID fallback; request bounded lookup/summaries separately |
| P1 / large catalogs | No name search | Supported filters + pagination; do not market first-page client filtering as global autocomplete |
| P1 / domain feedback | Generic `BUSINESS_RULE_VIOLATION` has no stable reason subtype | Local preflight hints plus translated generic 422 fallback; separate backend reason-code proposal |
| P2 / readable history | Actor UUIDs, no safe actor summary | Display identifier/system label; later authorized minimal actor projection |
| P2 / concurrent edits | No ETag/version write precondition | Minimal PATCH, preserve dirty drafts, offer reload; cannot promise lost-update prevention |
| P2 / route restructuring | No atomic multi-leg replacement | DRAFT sequence edits only; request transactional operation separately |
| Before broad production | No recovery/password change/offboarding/invitation lifecycle | Separate product/backend decision; no dead links on login/user screens |
| Product review | Brand/logo, final colors/density, signup availability | Use MTMS text brand, light tokens below, company signup exposed as existing capability |
| Product review | Display time-zone default | Propose UTC initially, explicit IANA zone preference; Europe/Chisinau may be selected, never inferred from language/city |

No credentials, database URLs, bootstrap account passwords, live DEV assumptions or
backend modifications are needed to approve this blueprint. Test identities and healthy
LOCAL services are necessary before claiming Increment 1 integration acceptance.

## 5. Application architecture and proposed files

Use a client-rendered SPA, React strict mode, no SSR/public SEO requirement. Select
React Router **Data mode** with `createBrowserRouter`, nested layouts, route errors
and route-level access guards. TanStack Query owns server state; route loaders may
gate navigation but must not introduce a second remote-state cache. No framework-mode
server or extra global-state/form library is needed.

```text
mtms-frontend/
  docs/
    INCREMENT-0-AUDIT.md
    contracts/
      backend-openapi.yaml          # Increment 1: reviewed immutable snapshot
      backend-contract.json         # commit, SHA-256, source path
  scripts/
    generate-api.mjs                 # deterministic generation; no backend mutation
    check-api-contract.mjs           # digest + generated-output drift
  src/
    main.tsx
    app/
      bootstrap.tsx
      providers.tsx                 # Query, session, i18n, Ant ConfigProvider/App
      router.tsx
      layouts/{AppLayout,AuthLayout}.tsx
      navigation.ts                 # typed route + capability metadata
      pages/                        # workspace, forbidden, not-found, route error
    api/
      generated/schema.d.ts         # openapi-typescript output, never hand-edited
      types.ts                      # named aliases, request/response types
      http.ts                       # authenticated transport and cancellation
      public-http.ts                # no recursive auth interceptor
      errors.ts
      query-keys.ts
    modules/
      auth/
        api.ts
        schemas.ts
        pages/{LoginPage,SignupPage}.tsx
        session/                    # state machine, coordinator, generation fence
      shipments/{api,queries,schemas,pages,components}/
      shipment-legs/{api,queries,schemas,components}/
      locations/{api,queries,schemas,pages,components}/
      carriers/{api,queries,schemas,pages,components}/
      users/{api,queries,schemas,pages,components}/
    realtime/                       # Increment 5 socket adapter; no shipment socket in 1
    shared/
      ui/                           # a few repeated table/error/status patterns
      permissions/                  # typed capability predicates, not JWT decoding
      dates/                        # explicit instants and display-zone formatting
      theme/                        # Ant tokens, minimal global CSS
      i18n/
        index.ts
        locale-config.ts
        locales/{en,de,es,ru}/       # common/auth/validation first; modules later
  tests/
    unit/
    integration/
    e2e/
    helpers/
  .env.example                      # public/server-only local settings, no secrets
  package.json / package-lock.json
  tsconfig*.json / vite.config.ts
  vitest.config.ts / playwright.config.ts
  eslint.config.js / .prettierrc.json
```

This is the target layout, not a request to scaffold empty future modules in Increment 1.
Prefer files over one-item directories until a module needs subdivisions. Tests may
group by module under these folders; do not duplicate the same behavior at every level.

Dependency flow: page → module query/mutation → module API → shared HTTP transport.
The composition root injects session access into the HTTP client, avoiding an auth/API
circular import. Transport maps errors; modules understand domain payloads. Realtime
uses the same session coordinator and invalidates queries rather than mutating DTOs
from event payloads. Shared UI cannot import business modules.

### API interfaces and query policy

Proposed boundaries (signatures only; no implementation in this increment):

```ts
interface SessionCoordinator {
  bootstrap(): Promise<void>;
  login(input: LoginInput): Promise<void>;
  signup(input: SignupInput): Promise<void>;
  getAccessToken(): Promise<string>;
  refresh(reason: 'expiry' | '401' | 'socket'): Promise<void>;
  logout(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

interface ApiFailure {
  kind: 'http' | 'network' | 'cancelled' | 'invalid-response';
  status?: number;
  code?: string;
  requestId?: string;
  retryAfterSeconds?: number;
  issues?: Array<{ path: Array<string | number>; code: string }>;
}
```

`LoginInput`/`SignupInput` and HTTP DTO aliases come from generated operation types;
Zod supplies runtime form checks. Do not define every DTO a second time. Keep the
public session snapshot token-free; token reads are only for transport/socket code.

Query key convention: `['private', sessionGeneration, userId, currentRole,
organizationScope, resource, operation, normalizedParams]`. Organization scope is an
explicit `all` or UUID, never an accidental undefined tenant. Include IDs, pagination,
filters and owner context as needed. Tokens are never key values. An account/role
boundary cancels requests and removes all protected cache, with generation checks
preventing late responses from entering the new session. Context changes cancel/remove
affected data and future subscriptions. No persisted private cache or offline queue.

Use URL state for list filters/page; reset page after filter changes. Local state owns
dialogs/drafts. On confirmed mutation success invalidate relevant scoped queries.
Do not auto-retry writes, especially after an ambiguous timeout. A definitive auth 401
allows one replay after coordinated refresh; exclude auth endpoints. Generic business
errors and 403/404/409/422 must not trigger refresh loops.

Map server `code`/validation paths to translation keys, not English message matching.
Expose a safe request ID for support. Handle 429 Retry-After and transport/unavailable
states separately from invalid credentials. Never include tokens/passwords/raw errors
in logs, cache keys, URL parameters or browser telemetry.

## 6. Session state machine and browser connectivity

Proposed states: `bootstrapping`, `anonymous`, `authenticating`, `authenticated`,
`refreshing`, `unavailable`, `loggingOut`, `signedOutPendingRevocation`.

1. Capability-check the secure context and cross-tab primitives before cookie-changing
   auth work. On reload acquire the origin-wide auth lock, inspect session-block
   metadata, then send JSON `{}` to refresh. Protected queries remain disabled.
2. Store access JWT only in module memory. Refresh cookie is backend-owned: HttpOnly,
   SameSite Strict, path `/api/v1/auth`, host-only, seven days, Secure in DEV/PROD.
   Access JWT lifetime is 900 seconds. Login/signup/refresh establish current API user;
   use `/users/me` to reconcile identity on focus/permission errors as appropriate.
3. One per-tab promise coalesces local callers; one named **exclusive Web Lock**
   serializes all tabs' bootstrap/refresh/login/signup/logout cookie operations.
   Read current block/generation metadata only after entering the lock. Never capture
   refresh credentials in JS, steal a held lock, or race two refresh POSTs.
4. BroadcastChannel carries session-change/logout/permission-refresh notifications,
   never persisted credentials. Prefer no token messages: a tab needing its own token
   may refresh under the same lock using the browser's latest cookie. Other valid access
   tokens remain usable until expiry/revocation. Refresh completion alone must not make
   every tab refresh again (avoid rotation storms).
5. Login/signup/account change fences previous requests and clears old cached data.
   Other tabs discard old identity and revalidate before protected work. Local generation
   counters plus a non-sensitive shared session epoch reject stale asynchronous results.
6. On refresh 401 become anonymous everywhere only if the response still matches the
   active shared epoch/operation; an old-account failure cannot sign out a newer account.
   On network/5xx or unknown rotation outcome, block automatic repeated rotation. Before
   a cookie-changing request, persist a non-sensitive in-flight operation marker under
   the lock; resolve it only after a known outcome. Owner loss or inaccessible marker
   persistence must fail closed, not trigger lock stealing or timed retries. Define
   recovery that accounts for outstanding requests: a new login alone cannot fence a
   delayed old Set-Cookie response. An aborted fetch does not prove the server did not
   rotate. This requires browser fault-injection tests and explicit recovery guidance.
7. Logout first blocks protected work, cancels requests, clears private cache/token,
   disconnects future sockets, and notifies other tabs. Under the auth lock send `{}`.
   On confirmed 204 finish sign-out. On failure retain a cross-tab/reload session-block
   marker and show revocation is unconfirmed; do not silently restore on reload.
   Clear the marker under the lock only after safe recovery has addressed any
   outstanding cookie-changing operation and explicit re-authentication succeeds.
8. Only non-sensitive language/time-zone/session coordination metadata may use local
   persistence. Never store access/refresh tokens in localStorage, sessionStorage,
   IndexedDB, URLs, query persistence or service-worker caches.

Native Web Locks and BroadcastChannel are present at the requested browser baselines,
including Safari 15.4. Feature detection is still required for disabled/restricted APIs.
Fallback for notifications: storage events with **non-sensitive** invalidation metadata,
plus revalidation on focus. Missing Web Locks must fail closed with a localized
capability/recovery view; a timed localStorage lease is not an equivalent mutex.
If a required browser fails native coordination in testing, Increment 1 is not accepted
until a separately reviewed safe fallback resolves it; do not lower the browser baseline.

Browser request topology:

```text
Browser: one application origin
  /                 -> Vite locally; static frontend in DEV/PROD later
  /api/v1/*         -> Express (full path + browser Host preserved)
  /socket.io/*      -> same backend (polling + WebSocket upgrades)
```

Use relative API/socket URLs. LOCAL backend target defaults to `http://localhost:3000`
only if that matches the running service; frontend dev port may be 5173. Keep hostname
usage consistent. Proxy settings are server-side configuration, not credentials in a
`VITE_*` bundle. The socket handshake compares Origin host/port to Host; blindly setting
`changeOrigin: true` breaks this. No CORS middleware is present. Two related subdomains
are not the same origin.

LOCAL localhost is suitable for secure-context APIs; non-local deployment requires HTTPS.
DEV/PROD cookie/proxy verification and Caddy changes are not authorized by Increment 0
or needed to modify backend now. Existing Caddyfile only proxies the API domain, and
the backend deployment script does not deploy frontend assets.

Realtime protocol is reserved for Increment 5: one client per active tab, strict
`auth.accessToken`, acknowledged `shipment:subscribe`/`shipment:unsubscribe`, subscribe
then REST refetch, four ID-only events, paired-event coalescing, manual reconnect after
JWT expiry and REST fallback. No whole-list live guarantee, durable replay or inbox.

## 7. Design system, navigation and wireframes

### Visual foundation

Propose a restrained light corporate theme, MTMS text wordmark, no external font/CDN
dependency, system font stack with Cyrillic and Western European coverage. Use Ant
Design tokens and a small global stylesheet, not a second component/style framework.

| Token / pattern | Proposal |
| --- | --- |
| Primary / links | `#165DFF`; verify text/button contrast for the final rendered states |
| Main text / secondary | `#172B4D` / `#475569` |
| App background / surface / border | `#F5F7FA` / `#FFFFFF` / `#D8E0EA` |
| Success / warning / error | `#237804` / `#AD6800` / `#B42318`; text + icon, never color alone |
| Radius / spacing | 6 px; 4 px scale (4/8/12/16/24/32) |
| Typography | 14 px base, 20–24 px page heading, 12 px supplementary text with adequate contrast |
| Controls / tables | 36–40 px controls, 44–48 px rows; 44 px touch targets on narrow layouts |
| Shell | 232 px collapsible sidebar, 64 px header, 24 px desktop gutters / 16 px narrow |
| Responsive | Sidebar becomes accessible menu drawer below 992 px; forms stack below 768 px; wide tables scroll locally |
| Dates/status | Visible display-zone label; stable status tags with translated text and optional icon |

Use ordinary flex/grid, media queries, CSS variables and sRGB colors. Avoid required
container queries, `:has()`, CSS nesting, color-mix/OKLCH, View Transitions or newer
viewport units without a working fallback. Firefox 100 and Chromium 100 are limiting
targets even when Safari supports a feature. Keyboard focus, field labels, live error
regions, focus return from dialogs, reduced motion and contrast are acceptance checks.

### Route and navigation blueprint

| Route | Roles / purpose | First implemented |
| --- | --- | --- |
| `/login`, `/signup` | Public; authenticated sessions redirect safely to workspace | 1 |
| `/` | Protected shell/identity landing; later redirects to `/shipments` | 1, redirect in 3 |
| `/forbidden`, `*` | Forbidden/not-found and route error views; no data disclosure | 1 |
| `/locations`, `/carriers` | Staff menu; customers may read authorized deep links without create actions | 2 |
| `/shipments`, `/shipments/new`, `/shipments/:id` | All read; staff create/edit only | 3 |
| `/shipments/:id/legs/:legId` | Deep-linkable editor drawer/panel; mobile full-page presentation | 4 |
| `/users` | admin/super_admin only | 6 |
| `/profile` | Read-only account, organization UUID/name when available, logout | 6; basic identity/logout already in shell in 1 |

Staff sidebar order: Shipments, Locations, Carriers; Administration → Users for
administrators. Customer sidebar: Shipments; account/profile in header. Global admin
eventually gets explicit organization context and all-organizations read mode, gated
by the organization-discovery dependency. No dashboard, maps, flights, notification
bell, organization CRUD or recovery link without corresponding APIs.

On nested leg deep links, verify the returned `leg.shipmentId` matches the route
parent; `/legs/{id}` alone does not bind that frontend URL relationship.

Only expose links to delivered screens. Increment 1's protected landing shows current
identity and session controls, not fake shipment data or a catalog/dashboard placeholder.
Safe return navigation accepts only validated same-app relative paths; reject absolute
URLs and protocol-relative destinations. Do not trust a redirect parameter blindly.

### Low-fidelity screen wireframes

The following are planning sketches, not implemented UI or approved final visuals.

```text
LOGIN / COMPANY SIGNUP
+--------------------------------------------------------------+
| MTMS                                      Language [English] |
|             Sign in to your workspace                        |
|             Email            [________________]              |
|             Password         [________________] [show]       |
|             [Sign in]                                        |
|             [Create a new company]                           |
|             Inline field errors / rate-limit / retry state    |
+--------------------------------------------------------------+
Signup uses company name, first/last name, email, password.
No role selection, existing-company picker or unavailable recovery link.

SHIPMENT LIST
+-------------+------------------------------------------------+
| MTMS        | Company context / UUID    Time zone  Language User|
| Shipments   | Shipments                       [+ New shipment] |
| Locations   | Reference (exact) [____] Status [All] [Apply]     |
| Carriers    | Reference | Origin -> Destination | Status | Date|
| Users*      | ... server page ...                              |
|             | Loading / empty / error         Page 1 / N [20] |
+-------------+------------------------------------------------+
* Administrator only; customer has no create action or admin menu.

SHIPMENT DETAIL
+-------------+------------------------------------------------+
| Navigation  | Shipments / REF-123         [Edit] [Next action] |
|             | Status [PLANNED]  Owner ...  Origin -> Destination|
|             | Description / timestamps / visible display zone  |
|             | Route: [ROAD] -> [AIR] -> [ROAD]   (schematic)    |
|             | Legs: sequence, endpoints, carrier, planned/actual|
|             | [Add leg] if allowed; explicit status commands   |
|             | History: oldest-first timeline + page controls   |
+-------------+------------------------------------------------+
Cancellation is separate, confirmed, and explains no cascade/undo.
Unresolved labels show an honest UUID fallback, not "record deleted".

LEG EDITOR (DRAWER ON DESKTOP, FULL WIDTH ON MOBILE)
+--------------------------------------------------------------+
| Leg 2 / AIR                         Parent status ... [Close] |
| Sequence [2]  Mode [AIR]  Carrier [paged authorized picker]     |
| From [location picker]       To [location picker]              |
| Planned departure/arrival    [date + time]     Zone [UTC]      |
| Actual departure/arrival     [date + time]     Zone [UTC]      |
| Route/date hints; server error; remote-change notice           |
| [Cancel editing] [Save changes]   Separate status command      |
+--------------------------------------------------------------+
No flight number/status, driver, vehicle or auto-filled actual dates.

CATALOGS / USERS
+--------------------------------------------------------------+
| Locations / Carriers / Users*                  [+ Create]      |
| Supported filters only                        [Apply] [Reset] |
| Paged table, ownership/shared labels, loading/empty/error      |
| Create form: backend fields only, no unavailable Edit/Delete  |
| Server pagination; no local-only global name search            |
+--------------------------------------------------------------+
Locations: type/country/city/IATA/coordinates. Carriers: name/mode.
Users: name/email/role; initial password in create form, never table/logs.
```

## 8. Localization and dates

- Default `en`; supported `en`, `de`, `es`, `ru`. Persist explicit language preference
  only; update document `lang`, titles, breadcrumbs, form labels, accessibility labels,
  notifications and validation messages. Code, comments and technical docs stay English.
- Namespace convention: `common`, `auth`, `validation`, `shipments`, `legs`,
  `locations`, `carriers`, `users`. Example keys: `auth.login.title`,
  `common.actions.save`, `shipments.status.PLANNED`, `validation.required`.
  Within a namespace use stable semantic keys, not English sentences as identifiers.
- Ship complete shell/auth translations in all four languages in Increment 1.
  Fallback to English is defensive, not a substitute for complete translations.
  Add key parity/missing-key and interpolation checks. Avoid string concatenation;
  use i18next plural/interpolation rules and React escaping.
- Bind Ant Design ConfigProvider locale (`en_US`, `de_DE`, `es_ES`, `ru_RU`) and
  Day.js locale to the same selected language. Include date-picker/month/week labels,
  pagination, empty states, modals and validation; do not translate API enum payloads.
- Language and time zone are independent preferences. Propose initial UTC, with a
  visible IANA zone selector persisted as non-sensitive preference. Use `Intl` for
  display; date controls must explicitly convert selected zoned wall time to an
  instant with `Z`/offset. Do not infer airport zone from country/city/language.
- Reject or explicitly disambiguate nonexistent/repeated DST wall times rather than
  silently shifting them. Null dates stay unknown. Add DST round-trip tests when date
  editing arrives in Increment 4; shell zone formatting starts in Increment 1.

## 9. Increment 1 — detailed implementation checklist

Increment 1 is **not started**. After approval, deliver only foundation and sessions.
No catalogs, shipment CRUD, legs, user management, full profile or shipment realtime.

### A. Preflight and tooling

- [ ] Re-read instructions/plans and inspect frontend/backend status without overwriting
  unrelated work. Verify the pinned OpenAPI digest; report any drift before adapting DTOs.
- [ ] Review exact dependency candidates and peer/engine constraints in section 10;
  create an exact-pinned manifest and lockfile only now, without `latest` scaffolding,
  `--force` or `--legacy-peer-deps`. Review advisories before accepting the lock.
- [ ] Initialize React/TypeScript/Vite with browser and Node config separated; strict
  TS, no explicit any, React StrictMode, stable aliases. Do not copy backend TS settings.
- [ ] Configure lint/format, Vitest/RTL and Playwright. Add `dev`, `build`, `preview`,
  `typecheck`, `lint`, `format:check`, `test`, `test:e2e`, `api:generate`, `api:check` scripts.
- [ ] Explicitly configure browser JS/CSS targets, module-preload fallback and runtime
  feature policy; ensure dependency/dev optimization targets are considered too.

### B. Contract and transport

- [ ] Add reviewed contract snapshot + provenance manifest under `docs/contracts/`;
  generate `src/api/generated/schema.d.ts` deterministically using openapi-typescript.
  Drift checks must work without a sibling backend in CI and check a supplied new
  backend artifact/digest when available; no automatic rewrite of backend files.
- [ ] Add same-origin public/authenticated Axios clients, credentials, JSON bodies,
  typed auth operations, cancellation, 204 handling, error and Retry-After normalization.
- [ ] Separate refresh transport from authenticated interceptor; enforce one replay after
  a definitive 401 and no automatic mutation/network/refresh retry loops.
- [ ] Configure LOCAL `/api/v1` and `/socket.io` proxy with full paths and Host preserved,
  WS upgrade/polling support. Add `.env.example` and instructions containing no secrets.

### C. Session correctness

- [ ] Implement explicit state machine, per-tab single-flight and exclusive cross-tab
  auth lock. Include bootstrap/refresh/login/signup/logout in one lifecycle.
- [ ] Feature-detect coordination APIs; implement notification fallback and safe capability
  failure. Test unsupported/denied APIs without starting uncoordinated auth work.
- [ ] Keep tokens in memory; HttpOnly cookie stays untouched by JS. Add notification
  schema and non-sensitive generation/block markers; never persist credentials.
- [ ] Fence stale responses; cancel/remove protected query data after logout, account or
  current-role changes. Prevent old 401 handlers from refreshing the next account.
- [ ] Handle confirmed refresh 401 separately from offline/5xx/unknown outcomes; test
  owner-tab termination and no repeated ambiguous rotation. Avoid focus refresh storms.
- [ ] Logout broadcasts local clear promptly; failed server revocation is explicit and
  blocks reload restoration until resolved. Test races with login/refresh in another tab.
- [ ] Provide session token/expiry notifications usable by a future socket adapter;
  do not connect shipment sockets or implement Increment 5 in this increment.

### D. Shell, auth forms and localization

- [ ] Compose router/providers/theme/session/query clients with route error boundaries.
  Create responsive AppLayout/AuthLayout, identity header, language/zone preferences,
  protected `/` workspace, login/signup, forbidden/not-found/unavailable views.
- [ ] Implement safe internal return URL handling and current-user access predicates.
  Role-aware navigation exposes delivered pages only; no made-up organization directory.
- [ ] Login: normalize email, preserve password bytes/whitespace, match login-specific
  limits, pending/invalid-credentials/429/unavailable states, prevent duplicate submits.
- [ ] Signup: company + first/last name + email + password with exact constraints;
  no role/company ID fields, duplicate-email feedback, atomic success handling.
- [ ] Ant Form + Zod mapping, browser autocomplete attributes and accessible labels/error
  focus; do not add another form library. Preserve input on recoverable errors.
- [ ] Supply all shell/auth/common/validation strings for en/de/es/ru; synchronize Ant
  and date locales, document language and titles. Test language changes after errors.
- [ ] Display truthful identity/organization UUID and working logout; full `/profile`
  remains Increment 6. Do not show unavailable recovery/invitation buttons.

### E. Verification and handoff

- [ ] Unit/component: payload normalization without password trimming, validation/error
  paths, safe redirects, state transitions, single-flight, permissions, key parity,
  role/cache isolation and stale-response rejection. Test behavior, not implementation
  details or snapshots that merely mirror code.
- [ ] Real-backend browser: signup → reload → identity → logout; login errors/duplicate
  email/429; cookie flags/path and JSON/204 behavior through same-origin proxy.
- [ ] Use a dedicated LOCAL/CI backend and isolated tenants/identities; do not run
  destructive fixtures against shared DEV/PROD or assume mocked tests prove rotation.
- [ ] Open two pages in **one browser context** to share the refresh cookie; simultaneous
  bootstrap, 401 bursts, refresh vs logout, account switch vs delayed responses, tab
  suspension/close during refresh and failed logout/reload. Separate contexts do not
  test shared-cookie refresh races.
- [ ] Test four-role route/capability behavior with supplied isolated accounts. Do not
  provision global roles by backend/database changes without separate authorization.
- [ ] Check keyboard-only form/menu/dialog flows, focus, contrast, mobile layout, four
  locales, current-role reconciliation and no token persistence/logging.
- [ ] Run lint, format check, full frontend typecheck (app/config/tests), relevant tests,
  production build and deterministic API drift checks. Run current Chromium/Firefox/
  WebKit E2E, then baseline-browser smoke as available; document untested cells honestly.
- [ ] Document local commands, proxy/backend assumptions, browser matrix, pinned versions,
  executed checks, actual changed files, remaining blockers and recovery behavior.
  Stop for review; do not start Increment 2 or deploy.

Increment 1 acceptance requires real signup/login/reload/logout, safe simultaneous-tab
rotation, no session resurrection/private-data carryover, complete four-language shell,
and successful required checks. Missing baseline environments or a failing native-lock
case remain explicitly open acceptance items, not an implicit browser-support waiver.

## 10. Dependency and browser compatibility review

### Proposed exact direct versions

These candidates were checked against official documentation, release/package metadata
and declared engine/peer ranges. They are **not installed**, a resolved lockfile or a
claim of measured browser compatibility. Keep runtime packages separate from Node-only
build/test/generation tools. Exact transitive versions will be pinned by the lockfile.

| Package | Proposed pin | Rationale / remaining verification |
| --- | --- | --- |
| `react`, `react-dom` | `18.3.1` | Selected Ant Design/Router/Query peer pairing; no React 19 compatibility patch |
| `typescript` | `6.0.3` | Fits examined typescript-eslint range `<6.1`; do not copy backend TS 7 |
| `vite` | `7.3.8` | Maintained 7.3 branch; explicit older browser targets required |
| `@vitejs/plugin-react` | `5.2.0` | Declares Vite 7 support; plugin 6.3.0 is Vite 8-only |
| `antd` / `@ant-design/icons` | `5.29.3` / `5.6.1` | Corporate component foundation; actual baseline-browser smoke still required |
| `react-router` | `7.18.5` | React >=18 peer; Data mode SPA, no framework/server runtime |
| `@tanstack/react-query` | `5.107.1` | Documented browser floor below MTMS targets |
| `axios` | `1.21.1` | Verify selected-version interceptors/cancellation behavior |
| `zod` | `4.6.7` | Runtime validation beyond generated DTOs |
| `socket.io-client` | `4.8.4` | Matches backend; actual shipment connection deferred to 5 |
| `i18next` / `react-i18next` | `27.1.3` / `18.0.1` | Binding declares i18next >=27.0.1, React >=18 and TS 5/6/7 peers |
| `dayjs` | `1.11.23` | Explicit date/Ant locale utility; date editing tests arrive with legs |
| `openapi-typescript` | `7.13.0` | Build-only OpenAPI 3.1 generation; verify deterministic output |
| `vitest` / `jsdom` | `5.1.0` / `31.0.1` | Examined Node 24 requirements fit local 24.22.3 |
| `@testing-library/react` / `@testing-library/dom` | `16.3.3` / `10.4.2` | React behavior tests; verify full test integration |
| `@testing-library/user-event` / `@testing-library/jest-dom` | `14.6.10` / `7.0.1` | Examined DOM/Vitest peers fit |
| `@playwright/test` | `1.65.1` | Current-engine suite, not historical-browser certification |
| `eslint` / `@eslint/js` / `globals` | `10.14.0` / `10.0.1` / `17.14.0` | Flat config; check actual install and rule integration |
| `typescript-eslint` | `8.72.2` | Declares ESLint 10 and TS 6.0 support |
| `eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` | `7.1.1` / `0.5.8` | Examined ESLint 10 support |
| `prettier` | `3.10.1` | Standalone format check; no ESLint/Prettier integration package needed |
| `@types/react` / `@types/react-dom` | `18.3.31` / `18.3.7` | Keep types aligned to React 18 |
| `@types/node` | `24.19.2` | Node-only config/scripts; do not expose Node globals to browser app TS |

The inspected Node 24.22.3 satisfies examined Vite/plugin/Vitest/jsdom requirements.
Use npm's lockfile in the separate frontend repository; do not reuse the backend lock.
Review package advisories and transitive requirements when resolving Increment 1:
existence of a published version does not prove a safe, compatible full dependency graph.
If any peer fails, explicitly revise the pairing rather than using forced installation.
These version candidates are not a claim that every older-major package is preferable
forever; maintain patches and review upgrades with the browser acceptance suite.

### Browser configuration and unsupported features

For proposed Vite 7, configure both `build.target` and `build.cssTarget` explicitly:

```ts
['chrome100', 'edge100', 'firefox100', 'safari15.4']
```

Opera 86 is an explicit acceptance target; Chromium targeting does not replace running
Opera. Vite 7 defaults (Chrome/Edge 107, Firefox 104, Safari 16) are too new. Keep its
module-preload polyfill enabled. Consider the dev dependency optimizer target too;
run the production build in browser acceptance, not only the dev server. Syntax
transforms do not polyfill runtime APIs, DOM/CSS features or dependency behavior.
Do not add a broad legacy plugin unless a concrete unsupported feature requires it.

Ant Design documents recent-browser support, not a promise covering every fixed 2022
baseline. The selected v5 pairing is conservative. Optional CSS cascade-layer settings
are not required; do not assume Ant Design v6 is inherently incompatible without an
audit. Current v8 React Router is a different React baseline; the proposed v7 avoids an
unnecessary React upgrade. TanStack Query's documented browser floor fits our targets.

Native Web Locks and BroadcastChannel include Safari 15.4 support. Feature-detect and
require HTTPS/localhost. Avoid unguarded Temporal, new array/collection helpers, View
Transitions, Popover, `:has()`, container queries, CSS nesting and newer color functions.
Prefer supported APIs over indiscriminate polyfills. Restricted/private environments,
background tabs and operation-owner loss still require actual session tests.

### Browser acceptance matrix

| Target | Automated coverage to add in Increment 1 | Exact-baseline evidence still required |
| --- | --- | --- |
| Chrome 100+ | Current Playwright Chromium + production bundle | Chrome 100 in isolated target-version environment |
| Edge 100+ | Current Edge channel where available | Edge 100; do not infer branded-browser acceptance from Chromium alone |
| Firefox 100+ | Playwright current patched Firefox | Branded Firefox 100 in target-version environment |
| Safari 15.4+ | Playwright current WebKit | Actual Safari 15.4 on matching macOS/iOS test environment |
| Opera 86+ | Manual/current Opera smoke as available | Opera 86 target-version smoke; no official Playwright Opera project |

Each baseline smoke covers startup/production JS+CSS, responsiveness, forms/menus, all
four locales, lock/channel capabilities, shared-cookie two-tab refresh, logout/reload
and error states. Catalog/date picker and Socket.IO flows are added in their own
increments. At present **none of these browser cells has been run**.

Playwright ships patched browsers and its WebKit build is not branded Safari 15.4;
changing a project name or user agent cannot establish historical support. Baseline
browser/OS VM or browser-service access is an outstanding test-environment item. No
service subscription or historical browser installation was performed by this audit.

### Primary references used for compatibility decisions

- [Vite maintenance policy](https://vite.dev/releases),
  [Vite 7 browser targets](https://v7.vite.dev/guide/build),
  [Vite 7 build/CSS options](https://v7.vite.dev/config/build-options).
- [React plugin 5.2.0 manifest](https://raw.githubusercontent.com/vitejs/vite-plugin-react/plugin-react@5.2.0/packages/plugin-react/package.json).
- [Ant Design compatibility](https://ant.design/docs/react/compatible-style/),
  [v5 changelog](https://5x.ant.design/changelog/),
  [5.29.3 manifest](https://raw.githubusercontent.com/ant-design/ant-design/5.29.3/package.json).
- [React Router 7.18.5 manifest](https://raw.githubusercontent.com/remix-run/react-router/react-router@7.18.5/packages/react-router/package.json).
- [TanStack Query requirements](https://tanstack.com/query/latest/docs/framework/react/installation).
- [TypeScript 6.0.3 manifest](https://raw.githubusercontent.com/microsoft/TypeScript/v6.0.3/package.json),
  [typescript-eslint 8.72.2 manifest](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/v8.72.2/packages/typescript-eslint/package.json),
  [Vitest 5.1.0 manifest](https://raw.githubusercontent.com/vitest-dev/vitest/v5.1.0/packages/vitest/package.json).
- [react-i18next 18.0.1 manifest](https://raw.githubusercontent.com/i18next/react-i18next/v18.0.1/package.json),
  [i18next 27.1.3 manifest](https://raw.githubusercontent.com/i18next/i18next/v27.1.3/package.json).
- [Safari 15.4 release notes](https://webkit.org/blog/12445/new-webkit-features-in-safari-15-4/),
  [Web Locks semantics](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).
- [Playwright browser support](https://playwright.dev/docs/browsers).
- Published package/version metadata: [Axios](https://www.npmjs.com/package/axios),
  [Zod](https://www.npmjs.com/package/zod?activeTab=versions),
  [Socket.IO client](https://www.npmjs.com/package/socket.io-client?activeTab=versions),
  [OpenAPI generator](https://www.npmjs.com/package/openapi-typescript?activeTab=versions),
  [React Testing Library](https://www.npmjs.com/package/%40testing-library/react?activeTab=versions),
  [React types](https://www.npmjs.com/package/%40types/react?activeTab=versions).

The sources support candidate selection and documented compatibility constraints;
only the future resolved installation, production build and target-browser runs can
validate the complete frontend dependency graph.


## 11. Increment 0 verification and approval boundary

Performed: read-only repository/contract/source/test-definition review; backend commit,
contract digest and working-tree inspection; local Node/npm version inspection; official
documentation/package research; Markdown and diff checks for this report.

Not performed: npm install, React initialization, DTO generation, application tests,
TypeScript compilation, lint/build, database/service startup, real browser/API sessions,
remote environment checks or deployment. There is no frontend toolchain to run yet;
these checks are Increment 1 work and are not reported as passed.

Approval requested next: Increment 1 only, using the proposed architecture, theme,
session design and dependency candidates, with UTC as the initial explicit display
zone. Brand and baseline test-environment details can be refined during that increment.
Any backend extension, altered authentication security model or deployment-topology
change requires its own review. No subsequent increment is implicitly approved.
