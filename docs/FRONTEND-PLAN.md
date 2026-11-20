# MTMS frontend development plan

Prepared on 2026-11-16 from the current repository. This is a proposed development
plan, not an implemented frontend or an approved change to the backend architecture.

## 1. Product direction

Build an authenticated web workspace for road and air freight operations. The primary
workflow is to create a shipment, assemble its transportation legs, assign carriers,
record execution, and inspect the resulting history. Customers use a read-only view
of shipments in their organization. Company administrators additionally manage users;
global administrators can work across organizations.

The first frontend release should expose the existing operational API. Maps with live
positions, provider-derived routes, flight information, and persistent notifications
belong to later increments because their backend APIs do not exist yet.

Proposed defaults for planning: desktop-first operations, responsive customer views,
Russian initial interface with centralized translation strings, and an explicit display
time zone. Confirm language, branding, browser support, and frontend technology before
implementation. Code and technical documentation remain in English.

## 2. Repository assessment

The review covered project/module Markdown documentation, HTTP routes and OpenAPI,
validation schemas, services, repositories, authentication and authorization,
migrations, Socket.IO, caching, configuration, lifecycle, logging, test coverage,
Docker/CI, and deployment, backup, and monitoring scripts.

This was a static review. Backend tests, builds, migrations, and remote environment
checks were not executed for this planning task. Existing test definitions and CI
configuration describe verification coverage, not proof of a currently healthy deployment.

### Implemented capabilities

| Area | Current implementation | Frontend consequence |
| --- | --- | --- |
| Authentication | Signup, login, refresh rotation, logout, current user | Complete browser session flow can be built |
| Authorization | `super_admin`, `admin`, `dispatcher`, `customer`; current database role and tenant checks | Use role-aware navigation and actions; server remains authoritative |
| Organizations | Table/repository and atomic company signup | No organization listing, details, or management API |
| Users | Administrator-only list/create; role and exact email filters | User directory and creation form; no edit, delete, invitations, or password recovery |
| Shipments | List/create/details/PATCH, status transitions, paginated event history | Operational shipment workspace is feasible |
| Legs | List/create/details/PATCH, status/carrier commands, route validation | Sequential route editor and execution controls are feasible |
| Carriers | List/create, ROAD/AIR filter, shared/private visibility | Catalog and picker; no details-by-ID, update, delete, or name search |
| Locations | List/create, type/country/city/IATA filters, coordinates | Catalog and picker; no details-by-ID, update, delete, or name search |
| Real-time | Four Socket.IO shipment/leg events after commit | Refresh REST state after notifications; delivery is best effort |
| Cache | Redis cache for carrier/location lists, default TTL 300 seconds | Maintain a separate scoped browser query cache and invalidate after mutations |
| Tracking/notifications | Database tables only | No live cargo position, notification inbox, unread count, or read-state API |
| External providers | Planned configuration and documentation only | No road geometry/duration or flight-status screens backed by real APIs yet |
| Infrastructure | Diagnostics, Docker, CI/GHCR, manual DEV deployment, backups | Extend deployment for the frontend; existing scripts only deploy the backend |

There are eleven migrations and ten business tables. The repository contains no frontend
application. The model also lacks structured cargo weight, dimensions, package counts,
consignee/contact fields, vehicle/driver assignments, shipment documents, and an AIR leg's
flight number/date association. Do not design editable forms that imply these fields exist.

### Documentation discrepancies to resolve separately

- `AGENTS.md` describes the initial infrastructure phase; the actual implementation is
  substantially further along. Its development and security instructions still apply.
- `PROJECT.md` combines future requirements and implemented status. Its statement that
  the overall shipment status is derived from the lifecycle must not be interpreted as
  automatic recalculation: `ShipmentsService.update` changes it explicitly.
- `SHIPMENTS.md` still says WebSocket events are unimplemented near its end. They exist
  in `src/websocket/shipment-sockets.ts` and are wired in `src/server.ts`.
- Earlier carrier documentation says assignment is not included in that increment;
  assignment now exists through the leg API. It is not a carrier-catalog mutation.
- `AUTH.md` says proxy trust is disabled. The actual application accepts an explicit
  `TRUST_PROXY_IPS` allowlist, and the HTTPS Compose overlay configures it.
- Some deployment prose describes HTTPS as future work, while Caddy/HTTPS configuration
  exists and later documentation reports operator verification. Local files alone do
  not establish what is currently running remotely.

Use the actual routes, schemas, services, and tests to resolve these differences, then
keep [OpenAPI](openapi.yaml) and the focused documents synchronized with reviewed changes.

## 3. MVP screens and permissions

### Navigation

| Proposed page | Scope and behavior | Existing API |
| --- | --- | --- |
| `/login` | Email/password, rate-limit feedback, safe return to requested page | `POST /auth/login` |
| `/signup` | New company and its first administrator; no role/company picker | `POST /auth/signup` |
| `/shipments` | Main landing page, paginated list, status and exact reference filters | `GET /shipments` |
| `/shipments/new` | Reference, origin, destination, description; creates DRAFT | `POST /shipments` |
| `/shipments/:id` | Summary, ordered route, legs, status actions, history | Shipment details, nested legs/events, PATCH |
| Leg panel or nested page | Carrier, locations, sequence, planned/actual times, commands | `GET/PATCH /legs/:id`, `POST /legs/:id/events` |
| `/locations` | Paginated catalog and creation form | `GET/POST /locations` |
| `/carriers` | Paginated catalog and creation form | `GET/POST /carriers` |
| `/users` | Company/global user list and creation form | `GET/POST /users` |
| `/profile` | Read-only current identity, role, organization ID, logout | `GET /users/me`, `POST /auth/logout` |

All business endpoints above use `/api/v1`. Add authenticated layout, breadcrumb
navigation, loading/empty/error states, an inaccessible-resource page, and a not-found
page. A customer can use a simpler menu centered on shipments and profile even though
the API permits read access to reference catalogs.

### Role matrix

| Action | super_admin | admin | dispatcher | customer |
| --- | --- | --- | --- | --- |
| Read shipments, legs, history | All organizations | Own organization | Own organization | Own organization |
| Create/edit shipments and legs | All organizations | Own organization | Own organization | No |
| Read reference catalogs | Global or selected company + shared | Own + shared | Own + shared | Own + shared |
| Create private locations/carriers | Selected organization | Own organization | Own organization | No |
| List/create users | Any organization, any role | Own organization, non-global roles | No | No |
| Create shared reference records | No HTTP API | No | No | No |

`customer` currently sees every shipment in its organization, not just shipments assigned
to that particular person. There is no per-customer shipment relationship. A different
customer access model requires a backend/domain decision before UI implementation.

For a global administrator, show an explicit organization context and a separate
"All organizations" read mode. Require a concrete owner for creation in the UI, even
though the API defaults to the administrator's associated organization. Reference
pickers for an existing shipment must use that shipment's owner, not the administrator's
home organization. Do not send `organizationId` to strict company-scoped shipment,
carrier, or location endpoints.

## 4. Proposed frontend architecture

### Technology proposal

Recommend a separate `mtms-frontend` application/repository with its own lockfile and CI.
Keep the Express backend and database architecture unchanged. A separate frontend
avoids introducing browser build settings into the current Node/CommonJS project.
Repository layout is a decision to confirm; a monorepo migration is not required.

| Responsibility | Proposal | Reason |
| --- | --- | --- |
| UI | React + strict TypeScript | Typed components for a substantial authenticated workspace |
| Build and local server | Vite | Client application build and local API/socket proxy |
| Navigation | React Router | Nested shipment pages, URL filters, protected routes |
| Server state | TanStack Query | Scoped queries, pagination, mutation invalidation and refetch |
| HTTP | Axios wrapper | Centralized credentials, authentication, errors and cancellation |
| UI components | Ant Design with a small MTMS theme | Tables, forms, dialogs, date controls and consistent application layout |
| Input validation | Zod | Explicit form/payload validation aligned with server constraints |
| Real-time | `socket.io-client` | Matches the implemented backend protocol |
| API types | `openapi-typescript` | Generate HTTP DTO types from the existing OpenAPI 3.1 document |
| Testing | Vitest, Testing Library, Playwright | Unit/component behavior and actual browser journeys |

These are proposals, not dependencies installed by this task. Pin compatible versions
at initialization and verify React/UI-library/TypeScript compatibility. Avoid copying
the backend's Node-specific TypeScript configuration into the browser application.

The SPA choice is based on the current product: authenticated operations with an existing
REST backend and no specified server-rendering or public-search requirements. React's
documentation describes the tradeoffs of starting with a build tool; routing, fetching,
and session handling still need deliberate architecture. See [React's guidance](https://react.dev/learn/build-a-react-app-from-scratch).
React Router offers multiple integration modes; select one explicitly and let TanStack
Query own remote state. See [router modes](https://reactrouter.com/start/modes).

Ant Design is a proposed enterprise UI foundation, subject to visual approval; see its
[React documentation](https://ant.design/docs/react/introduce/). Do not add a second
form-state or global-state library until a concrete need appears. Use component state
for dialogs and drafts, URL state for list filters, and a small session provider.

### Target structure (revised 2026-11-17)

The user agreed to responsibility-based directory principles. Source migration is
approved on 2026-11-17; see the [refactor checklist](ARCHITECTURE-REFACTOR-PLAN.md).
That document defines exact boundaries, file destinations and verification steps;
the Increment 1 source now follows this layout.

```text
src/
  app/                 # router, providers, initialization
  containers/          # screen/layout orchestration and business actions
  components/          # application-specific presentation through props
  services/            # API transport, endpoint groups, session and business logic
  queries/             # QueryClient, keys, query/mutation hooks, invalidation
  hooks/               # other custom React hooks
  interfaces/          # shared types and generated OpenAPI contract
  constants/           # named configuration, paths, limits and timings
  utils/               # small general helpers without a more specific owner
  realtime/            # socket lifecycle, when its increment is approved
  shared/
    ui/                # universal presentation controls
    dates/
    navigation/
    permissions/
    i18n/
    theme/
tests/{unit,integration,e2e}/
```

Containers call query/mutation hooks; domain services own endpoint operations and the
API service owns transport. Authentication retains its coordinated session-service
path. Components receive data and callbacks; UI state and translation are allowed.
Keep shared types in interfaces, local props beside components, and centralize named
constants where practical. Shared UI is universal; business-specific views belong in
components. Keep services grouped in descriptive `.ts` files and avoid unnecessary
fragmentation. Generate types from a pinned backend contract and verify regeneration.
Generated types do not implement runtime validation or authorization. Do not import
Knex records or backend service files into browser bundles. See the
[OpenAPI TypeScript documentation](https://openapi-ts.dev/introduction).

## 5. Browser connectivity and session design

### Use one browser origin

Proposed request topology:

```text
Browser -> application origin
  /                 -> frontend static files
  /api/v1/*         -> Express backend, preserving the full path
  /socket.io/*      -> same backend, polling and WebSocket upgrade
```

In LOCAL, proxy both paths from Vite to the local backend. Preserve the browser Host
for the Socket.IO proxy so it matches Origin; do not blindly enable `changeOrigin`.
Configure WebSocket upgrades and verify polling too. Vite provides path-based proxy
configuration; see [server.proxy](https://vite.dev/config/server-options#server-proxy).

In DEV/PROD, extend Caddy/hosting for the application origin and route API/socket requests
before the SPA fallback. Preserve Host and refresh cookie attributes. The current
`Caddyfile` only proxies the API domain and does not serve a frontend.

The separate frontend/API domains mentioned in `MONITORING.md` can remain deployment
addresses, but browser traffic should use the application origin's API proxy. Direct
cross-origin API access would require an explicit CORS/credentials/CSRF policy and a
Socket.IO origin-policy change. The current server has no CORS support, and the socket
handshake requires matching Origin/Host. Related subdomains do not make two origins equal.

### Session requirements

1. Keep the access token in memory. The backend owns the HttpOnly refresh cookie;
   never copy credentials into localStorage, URL parameters, analytics, or error reports.
2. Login/signup returns `data.accessToken`, `expiresIn: 900`, and `data.user`. Signup
   also returns an organization. Login/refresh/current-user responses do not provide
   the company name, so a persistent company label needs the organization API below.
3. On page reload, perform one coordinated `POST /auth/refresh` with JSON `{}` and
   cookies, then establish current identity before enabling protected queries.
4. Serialize refresh across HTTP requests and socket reconnects. Also coordinate across
   browser tabs: cookies are shared, and concurrent use of an old refresh token revokes
   the entire session family. A per-tab promise alone is insufficient. Consider Web Locks
   with BroadcastChannel session/logout notifications, with a tested browser-support
   fallback. See the [Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).
5. Make startup, refresh, login, and logout part of the same session lifecycle. Reject
   stale responses after logout or account changes so they cannot restore an old session.
6. Retry an authenticated request at most once after successful refresh following a
   definitive 401. Do not recursively refresh login/refresh failures. Do not blindly retry
   mutations after timeouts or ambiguous network failures; their transaction may have
   committed. The backend has no general idempotency-key API.
7. A refresh 401 ends the session. A transport/5xx failure should show recoverable
   unavailability rather than falsely claiming incorrect credentials; avoid automatic
   refresh retry loops when the rotation outcome is unknown.
8. Logout sends JSON `{}` to `/auth/logout`, clears memory/query state and disconnects
   sockets in every tab. A local clear after a network failure must not be presented as
   confirmed server-side revocation; prevent silent session restoration until resolved.
9. Request `/users/me` after successful startup session restoration and when a hidden
   tab becomes visible. Ordinary window focus must not trigger this request; coalesce
   overlapping identity checks within the same session. Refresh responses also update
   identity. JWT role decoding is not authoritative. Clear inaccessible data and
   subscriptions after account, role, or organization-context changes.

## 6. API client, forms, and data presentation

- Preserve actual response envelopes: `data.shipment`, `data.leg`, `data.user`, or
  `data.{collection,pagination}`. A logout 204 has no JSON body.
- Query keys include session identity, role/access context, selected organization,
  resource ID, filters, and pagination as appropriate. Cancel old requests on session
  changes and prevent late responses from repopulating the next user's cache.
- Keep protected data in memory; no persisted query cache or offline mutation queue
  in the MVP. Server Redis caching does not override HTTP `Cache-Control: no-store`.
- Use server pagination: default 20, maximum 100. Do not treat the first 100 rows as
  the complete dataset. Reset page when filters change; store shareable filters in URLs.
- Shipment reference filtering is exact and case-sensitive. User email is exact and
  case-insensitive. Location city is exact and case-insensitive. Arbitrary search/sort
  parameters, date ranges, and repeated query parameters are unsupported.
- Lists are generally newest-first; legs use sequence ascending; history is oldest-first.
  Reversing one page of history does not produce a global newest-first timeline.
- Build payloads from allowed fields. Preserve the difference between omitted fields
  and explicit `null`; never send an entire response DTO as PATCH. Convert numeric form
  inputs to JSON numbers. Do not trim passwords.
- Store and send timestamps as explicit instants (`Z` or offset). Show the selected
  display zone next to time controls; do not infer an airport's time zone from its city.
  Location records contain no IANA time zone. Test daylight-saving edge cases and null dates.
- `VALIDATION_ERROR.details` has paths/codes but no friendly messages. Translate common
  codes and form fields locally. A 422 has only a generic business-rule code: provide
  known preflight checks and a safe fallback, without claiming a specific server cause.
- Handle 401/session loss, 403, indistinguishable missing/foreign 404, duplicate 409,
  422, 429 with `Retry-After`, network errors, and 5xx separately. Expose `requestId`
  for support without dumping responses, tokens, or submitted passwords.
- Do not show a mutation as successful before the server confirms it. Invalidate affected
  queries afterward; TanStack Query supports targeted invalidation/refetch through
  [invalidateQueries](https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation).
- Preserve unsaved form input during background refetch. Notify users about remote changes
  instead of silently overwriting a draft. Minimal PATCH payloads reduce accidental
  overwrites, but the backend has no version/ETag precondition to prevent lost updates.

## 7. Shipment and route experience

### Create and plan

1. Create/select origin and destination locations.
2. Create the shipment with reference and optional description. It is saved as DRAFT.
3. Add legs in sequence with ROAD/AIR, endpoints, optional carrier and planned dates.
4. Show a textual route diagram and explain missing links/date conflicts while editing.
5. Request the explicit transition to PLANNED after the route is complete.

A shipment and its legs are created by separate requests, not one atomic wizard API.
If a later leg fails, retain the saved draft, show which steps succeeded, and allow
continuation. There is no DELETE endpoint to roll back the wizard from the browser.

### Lifecycle rules the UI must reflect

| Entity | Forward transitions | Cancellation |
| --- | --- | --- |
| Shipment | DRAFT -> PLANNED -> IN_PROGRESS -> COMPLETED | From each non-terminal status |
| Leg | PENDING -> READY -> IN_PROGRESS -> COMPLETED | From each non-terminal status |

There is no undo transition out of COMPLETED/CANCELLED. Use explicit action buttons,
not an unrestricted status dropdown. Confirm cancellation and explain its consequences.

Planning requires at least one non-cancelled leg, matching shipment endpoints, connected
legs, and non-decreasing known planned times in numeric sequence order. Sequence gaps
and missing dates are allowed; unknown dates do not reset the last known time.

After planning, every route mutation must leave a valid complete route. Intermediate
invalid states cannot be saved. A drag-and-drop reorder or a replacement of several
connected legs cannot be implemented reliably as arbitrary independent PATCH requests.
Use explicit sequence edits in DRAFT for the MVP; defer atomic route restructuring to a
separate backend contract. Cancelled legs keep their sequence numbers reserved.

Completion requires at least one non-cancelled leg and all such legs completed. Shipment
status never changes automatically when a leg changes. Shipment cancellation does not
cancel its legs; once the parent is cancelled/completed, further leg mutations are blocked.
Shipment metadata remains editable in terminal states subject to backend validation.

Carrier transport mode must match the leg. Carrier and dates can remain unknown; do not
invent a mandatory carrier-before-READY rule. Actual dates are entered explicitly, never
inferred from a status action. The backend validates actual chronology within a leg,
not across different legs. AIR endpoints are not currently required to be airports by
the API; stricter business rules need separate agreement.

For client-side route checks, load every relevant leg page before making a completeness
claim. A filtered/paginated subset is insufficient. Server validation remains decisive.

### History

Render the five existing event types with time, optional leg, description, and normalized
`from`/`to` metadata. The history covers lifecycle/carrier changes, not every metadata edit.
Creating a leg with a carrier records LEG_CREATED; it does not necessarily produce a
separate CARRIER_ASSIGNED event. Do not manufacture missing history.

Use PATCH for ordinary edits. Use `/legs/:id/events` when a status/carrier command needs
a description. The command endpoint changes state; it is not a free-form comment API.
No-op PATCH can succeed, whereas a no-op command returns 422. Avoid sending both forms
of the same action. Shipment status comments are not supported by the current PATCH API.

Event authors are UUIDs. Dispatchers/customers cannot call the administrator-only user
list to resolve names. Start with a safe identifier/system label or add a minimal,
authorized actor projection; do not expose the complete user directory for this purpose.

## 8. Real-time behavior

Use one Socket.IO connection per active application tab/session and subscribe primarily
to the open shipment. Authenticate with `auth.accessToken`; never use query-string JWTs.
Register listeners, await the subscription acknowledgement, then fetch current REST
state. Repeat this sequence after reconnect. If sockets are unavailable, retain REST
access with refresh controls and a visible connection state.

| Event | Invalidate/refetch |
| --- | --- |
| `shipment:updated` | Detail and relevant shipment lists |
| `shipment:status_changed` | Detail, lists, and shipment history |
| `leg:updated` | Leg detail, leg lists, route presentation, and history |
| `leg:status_changed` | Leg detail/list, history, and shipment completion eligibility |

Coalesce paired notifications to avoid duplicate requests. Payloads contain IDs and an
emission time, not updated records or a version. A leg event must not be treated as an
automatic shipment status change. REST is the source of current state.

On token expiry, the server explicitly disconnects the socket. Coordinate refresh with
the HTTP session manager, replace socket auth, and explicitly reconnect. If refresh is
proactive, reauthenticate the connection too: changing `socket.auth` alone does not extend
the old connection's JWT lifetime. See [Socket.IO client options](https://socket.io/docs/v4/client-options/).

Unsubscribe on navigation; clean up listeners on logout. No replay, outbox, connection
recovery, organization-wide room, or durable notification inbox exists. Even subscribing
to the visible shipment list cannot discover newly created shipments outside those
rooms. Refresh lists on focus/manual action, with modest polling if needed. Do not claim
the entire list is live. The server caps each connection at 100 shipment subscriptions.

## 9. Backend work needed for usable screens

These are proposed follow-up tasks, not endpoints available today. Keep each change
small, independently reviewed, tenant-scoped, documented, and tested.

| Priority | Proposed work | Why / dependency |
| --- | --- | --- |
| P0: browser foundation | Application-origin proxy for REST and Socket.IO | Needed before real browser session verification |
| P1: reference resolution | Bounded authorized batch lookup by IDs for locations/carriers, or equivalent embedded summary DTOs | Shipment/leg DTOs only contain IDs; avoid downloading whole catalogs or one request per cell |
| P1: organization context | Current-organization details and global-admin organization list | Company names and usable cross-company selection; full organization CRUD can wait |
| P1: reference selection | Paginated name search for carriers/locations | Needed as catalogs grow; current filters are too limited for general autocomplete |
| P1: domain feedback | Reviewed stable reason codes for route/transition errors | Precise field/action feedback beyond generic BUSINESS_RULE_VIOLATION |
| P2: readable history | Minimal authorized actor display data in event responses | Names without granting user-management access |
| P2: concurrent editing | Version/ETag preconditions for shipment/leg edits | Reliable detection of stale edits; updatedAt is not currently a write precondition |
| P2: route restructuring | Transactional multi-leg route edit/reorder | Needed for complex editing after planning |
| Later | Reference update/archive, user update/deactivation, account recovery/invitations | Complete administration and public production account lifecycle |

A private company pilot can use paginated reference pickers, cached loaded labels, and
clearly visible ID fallbacks temporarily. Missing labels must not be treated as missing
records just because they were absent from the first page. Do not ship an apparently
complete organization selector inferred from shipment/user pages. The full global-admin
workspace depends on organization discovery.

Password recovery, credential change, user offboarding, and first global administrator
provisioning need an agreed workflow before broad production use. Signup already supports
new company administrators; it does not solve existing-company invitations or global
administrator provisioning. These gaps do not block the initial local frontend prototype.

## 10. Incremental delivery order

Each increment includes its relevant unit/component tests and browser acceptance checks.
Do not postpone all validation to the final phase.

| Increment | Deliverables | Acceptance condition |
| --- | --- | --- |
| 0. Decisions and contract | Confirm stack/repository/origin/UI language; audit generated types; prioritize API gaps; wireframe login, list, detail, leg form | Screen actions map to implemented or explicitly planned API operations |
| 1. Application and session | Layout, router, shared controls, API client, login/signup/logout/restore, refresh coordination, permissions | Login and reload work; concurrent requests/tabs do not revoke the family; company signup creates only an admin |
| 2. Reference catalogs | Location/carrier lists, filters, creation, tenant-aware pickers; reference-resolution API increment | A dispatcher can create/select data, including a record beyond page one, without typing UUIDs |
| 3. Shipment read/create/edit | Main list, URL filters, DRAFT form, details, partial metadata edits, customer view | Draft survives reload; customer can read but cannot mutate; foreign deep links reveal nothing |
| 4. Legs and execution | Route editor, carrier assignment, dates, transitions, history, completion/cancellation | ROAD -> AIR -> ROAD scenario reaches COMPLETED using valid transitions; rejected operations preserve drafts |
| 5. Real-time | Subscriptions, invalidation, reconnect, token expiry, fallback refresh, unsaved-edit handling | Two sessions see confirmed changes; disconnect/reconnect repairs state without duplicate actions |
| 6. Administration | User list/create, profile, organization context and global-admin selection | Company admin cannot create a global admin or operate in another company; global actions target the selected owner |
| 7. DEV release | Frontend CI/image, same-origin HTTPS routing, deep-link fallback, browser suite and operational runbook | Complete journey works on DEV; frontend/API image pairing and rollback are documented |
| 8. Expansion | Provider information, maps/tracking, notification inbox, richer administration | Each feature has a backend contract and tests before becoming an available UI action |

Company pilot milestone: increments 1–4 plus essential company user provisioning from
increment 6. Full initial frontend release: increments 0–7, including global-admin
organization discovery if that role is exposed. Estimates should be made after increment
0; current API gaps and visual scope materially affect effort.

## 11. Acceptance and test strategy

Use dedicated LOCAL/CI services and test identities. Browser E2E tests must never run
destructive fixtures against DEV/PROD. Existing Supertest tests do not establish browser
cookie, origin, or proxy behavior. Playwright is proposed for actual browser workflows;
see its [documentation](https://playwright.dev/docs/intro).

Required scenarios:

1. Signup creates a company/admin, restores after reload, and rejects duplicate email.
2. Login handles invalid credentials and 429; refresh is serialized within/across tabs,
   including concurrent socket expiry; logout prevents stale session resurrection.
3. Build a ROAD/AIR/ROAD route, assign matching carriers, enter planned/actual dates,
   execute leg and shipment transitions explicitly, and verify persisted history.
4. Reject disconnected routes, backwards known times, mismatched carriers, duplicate
   references/sequences, skipped statuses, and premature shipment completion.
5. Cancel shipment/leg with the documented semantics and verify terminal restrictions.
6. Verify every role, two organizations, foreign deep links, global owner selection,
   role changes, and cache cleanup on account/context changes.
7. Validate pagination beyond 100 references and 20 legs/events; filters must not hide
   records from a supposedly complete picker or route validation.
8. Test socket expiry, acknowledged subscribe-before-read, reconnect resynchronization,
   paired event coalescing, and REST fallback with sockets unavailable.
9. Preserve dirty forms during remote updates, show useful 409/422 feedback, and avoid
   duplicate creates/commands after ambiguous failures.
10. Test UTC/offset round trips, display zones and daylight-saving boundaries; keyboard
    navigation, labels, focus return after dialogs, readable status text, and mobile detail views.
11. Verify HTTPS cookies, same-origin Host/Origin handling, polling/upgrades, deep links,
    missing assets returning proper errors, and API errors never becoming SPA HTML.

Unit/component tests cover payload construction, permissions, date handling, route hints,
error mapping, and session coordination. Network mocks cover failure states; a smaller
real-backend browser suite verifies the complete flow and tenant boundaries. CI runs
lint, frontend typecheck, tests, production build, contract drift checks, and image smoke
checks. For the DEV stage, the user approved manual-only browser E2E on 2026-11-21;
these runs do not gate DEV image publication. See [CI.md](CI.md).
Add pull-request checks explicitly: the current backend workflow only runs on main pushes.

## 12. Deployment and operations

- LOCAL: run frontend and backend directly on macOS, PostgreSQL/Redis in Docker; proxy
  to the actual local backend port. Keep `localhost`/`127.0.0.1` usage consistent.
- DEV: publish a separate frontend artifact/image; extend Caddy/Compose deliberately.
  Existing `mtms-deploy` updates only the backend and does not install frontend assets
  or new proxy files. Verify browser sessions through HTTPS, not just curl health checks.
- PROD: retain independent services/credentials and an explicit release approval.
  Record compatible frontend/backend image digests and promote tested artifacts.
- Prefer relative API/socket paths so the same frontend build can be promoted. Inject
  any necessary public deployment settings at runtime. Browser configuration is public;
  database/JWT/provider secrets must stay on the backend.
- Serve hashed assets with long immutable caching and the HTML entry with revalidation.
  Keep API/auth responses non-cacheable. SPA fallback must not swallow API/socket routes
  or serve index.html for missing JavaScript assets.
- Extend backup/runbook coverage to frontend/proxy configuration and image references.
  Retain prior frontend assets for active tabs during releases and define compatible rollback.
- Use the existing PROD monitoring plan for availability, supplemented by a browser
  smoke journey and sanitized client error reporting when implemented. An HTTP 200 on
  the frontend does not prove JavaScript startup, login, or real-time operation.

## 13. Later product phases

1. Road information: backend OpenRouteService integration, normalized geometry/distance/
   duration, provider failures and caching, then a route map. General road routing must
   not be presented as verified heavy-truck routing.
2. Air information: define a leg-to-flight identifier/date relationship, implement
   AeroDataBox DTOs/cache/errors, then show flight information. Flight status is not cargo
   delivery confirmation and must not automatically complete a leg.
3. Tracking: define ingestion/source/permissions and position-history API, then map
   positions with measurement time and freshness. Static location coordinates are not
   a shipment's live position. A schematic planned route can exist before live tracking.
4. Notifications: implement recipient rules, durable creation, list/unread/read APIs,
   then an inbox. Temporary socket/toast messages are not persisted notifications.
5. Dashboard: define operational metrics and add aggregate/date-filter APIs before
   claiming delay KPIs, trends, or transport utilization. A basic status total can use
   paginated response totals, but counts from only the loaded page are not global totals.

Payments, freight pricing/invoicing, customs workflows, route optimization, CMR/AWB
generation, full driver mobile applications, GPS hardware integrations, and enterprise
analytics remain outside the current MVP as described in [PROJECT.md](PROJECT.md).

## 14. Evidence and implementation references

| Decision area | Repository references |
| --- | --- |
| Product and scope | [PROJECT.md](PROJECT.md), [DATABASE.md](DATABASE.md), [AGENTS.md](../AGENTS.md) |
| HTTP contract | [openapi.yaml](openapi.yaml), [app.ts](../src/app.ts), module routes and Zod schemas |
| Session and current roles | [AUTH.md](AUTH.md), [USERS.md](USERS.md), [auth.service.ts](../src/modules/auth/auth.service.ts), [auth.routes.ts](../src/modules/auth/auth.routes.ts) |
| Shipment transitions | [SHIPMENTS.md](SHIPMENTS.md), [shipments.service.ts](../src/modules/shipments/shipments.service.ts) |
| Legs and route constraints | [SHIPMENT-LEGS.md](SHIPMENT-LEGS.md), [shipment-legs.service.ts](../src/modules/shipment-legs/shipment-legs.service.ts), [route-validation.ts](../src/modules/shipments/route-validation.ts) |
| Reference data | [CARRIERS.md](CARRIERS.md), [LOCATIONS.md](LOCATIONS.md), [CACHE.md](CACHE.md) |
| Real-time | [WEBSOCKET.md](WEBSOCKET.md), [shipment-sockets.ts](../src/websocket/shipment-sockets.ts), [server.ts](../src/server.ts) |
| Errors and operations | [ERRORS.md](ERRORS.md), [LOGGING.md](LOGGING.md), [LIFECYCLE.md](LIFECYCLE.md), [DIAGNOSTICS.md](DIAGNOSTICS.md) |
| Verification and delivery | [TESTING.md](TESTING.md), [CI.md](CI.md), [DOCKER.md](DOCKER.md), [DEPLOYMENT.md](DEPLOYMENT.md), [BACKUPS.md](BACKUPS.md), [MONITORING.md](MONITORING.md) |
