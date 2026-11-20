# MTMS Frontend — implementation roadmap for Codex

Status: agreed planning baseline, 2026-11-16. This document supplements `FRONTEND-PLAN.md`; the original backend assessment and its API constraints remain authoritative until verified against current code and OpenAPI.

## 1. Confirmed decisions

- Separate repository: `mtms-frontend`; do not migrate the backend into a monorepo.
- React + strict TypeScript + Vite, React Router, TanStack Query, Axios, Ant Design, Zod, Socket.IO client, `openapi-typescript`.
- Localization: English (`en`, default), German (`de`), Spanish (`es`), Russian (`ru`) using `i18next`/`react-i18next`; coordinate Ant Design locale and date formatting.
- Modern corporate, desktop-first UI; responsive customer and detail views. Start with a polished light theme, keep theme tokens extensible.
- Browser acceptance targets: Chrome 100+, Edge 100+, Firefox 100+, Safari 15.4+, Opera 86+ (2022-era baselines). Verify actual compatibility of pinned dependency versions; do not assume that latest releases work on these baselines. Test real target browsers where automation is insufficient.
- Existing Express backend is the authoritative source for permissions, business rules and data. No unapproved backend changes.
- LOCAL first, then isolated DEV, then PROD following release approval.

## 2. Product scope and boundaries

First release: authenticated shipment operations, organization-aware permissions, locations and carriers, legs, event history, user administration, and best-effort shipment-level realtime updates. Four roles: `super_admin`, `admin`, `dispatcher`, `customer`. Customer is read-only and currently sees **all shipments in their organization**. Global admins need explicit organization selection for creation and an all-organizations read mode.

Do not invent: organization management API, location/carrier details/update/delete/name-search APIs, password recovery/invitations, free-form event comments, shipment deletion, persistent notification inbox, live cargo positions, route geometry, flight-status API, arbitrary multi-leg transactional reordering, or document/cargo/vehicle fields. The original plan lists these gaps.

## 3. Architecture and engineering rules

Target layout revised 2026-11-17 according to the user's agreed directory principles.
The [architecture refactor](ARCHITECTURE-REFACTOR-PLAN.md) was approved on 2026-11-17
and implemented. This supersedes the original module-based layout.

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

Follow the refactor document for component/service boundaries, authentication's
session-service path, constants, migration destinations and acceptance checks.

Use URL state for pagination and filters; TanStack Query for server state; local React state for dialog state and unsaved drafts. No extra global state or form library unless justified. Generate DTOs from a pinned backend `openapi.yaml` version; run contract drift checks in CI. Never import backend services/Knex types into the browser.

### Connectivity and security

Use **one browser origin**: `/` serves frontend, `/api/v1/*` proxies to Express with full path preserved, `/socket.io/*` proxies polling and WebSocket upgrade. LOCAL Vite proxy; DEV/PROD Caddy. Backend currently has no general CORS support and Socket.IO checks Origin/Host, so direct cross-origin access is not a drop-in alternative.

Keep access JWT in memory, refresh token only in backend-controlled HttpOnly cookie. On reload coordinate `POST /api/v1/auth/refresh` with `{}`. Serialize refresh across HTTP and socket requests **and across tabs** to avoid refresh-token-family revocation. Assess Web Locks and fallback against target browsers. On 401 retry eligible authenticated requests at most once; do not blindly retry mutations after ambiguous failures. On logout clear private caches, socket subscriptions and memory across tabs; handle failed server-side revocation honestly. Treat role and tenant changes as cache boundaries. Do not store credentials in localStorage, URLs, logs or telemetry.

### Data correctness

Honor actual response envelopes (`data.shipment`, `data.leg`, `data.{collection,pagination}`) and logout 204. Server pagination default 20/max 100; no invented arbitrary search/sort. Reference filters are exact according to the original plan. PATCH only allowed fields and distinguish omitted vs `null`. Display an explicit user-selected time zone and send timestamps with offset or `Z`. Never infer airport timezone from city. Handle 401/403/404/409/422/429/5xx and network failures distinctly; show `requestId` when safe. Keep unsaved form changes when background refetch occurs.

### Localization and accessibility

Use translation keys for all UI strings, status labels, validation errors, confirmation dialogs and accessibility labels. Keep code and technical docs in English. Persist language preference locally (non-sensitive); default to English unless user selects another. Coordinate Ant Design `ConfigProvider` locale and date picker locale; test date/time zones separately from translation. Keyboard focus, dialogs, contrast, labels and responsive behavior are acceptance requirements.

## 4. Implementation increments

### Increment 0 — Contract audit and UX blueprint

Tasks:
1. Review current backend OpenAPI, route handlers, Zod schemas, authorization, websocket events and tests; resolve discrepancies in original `FRONTEND-PLAN.md` against current code.
2. Pin frontend toolchain versions compatible with five target browsers. Document browser test matrix and unsupported APIs/fallbacks.
3. Produce wireframes for login, shipment list, shipment detail, leg editor, catalogs and admin screens; define theme tokens and navigation by role.
4. Define API client interfaces, auth state machine, query-key conventions, route naming and localization key conventions.
5. Open a separate backend-gap backlog (reference ID resolution, organization discovery, name search, business reason codes), without silently implementing endpoints.

Done when every MVP screen action maps to an existing API or explicitly marked backend dependency; key UX decisions and browser compatibility approach are documented.

### Increment 1 — Application shell and session

Tasks: initialize repository, lint/format/typecheck, Vite, React Router, Ant Design theme, i18n (all four languages), error/not-found/forbidden views, responsive shell; Axios client and typed DTOs; login, company signup, refresh restore, logout, `/users/me`, role-aware navigation and protected routes; across-tab refresh coordination and socket-compatible session manager.

Done when login/signup/reload/logout work with real backend, simultaneous tabs and requests do not revoke token family, all visible shell/auth strings translate, and unit/component/browser auth tests pass.

### Maintenance step — Architecture refactor (approved 2026-11-17)

Before adding more business screens, review
[`ARCHITECTURE-REFACTOR-PLAN.md`](ARCHITECTURE-REFACTOR-PLAN.md). Approved scope: migrate
Increment 1 to the agreed responsibility-based layout, separate containers from
presentation, centralize shared constants, and preserve existing auth behavior and
contract. Keep the session algorithm and dependency versions unchanged. See `ARCHITECTURE-REFACTOR-REPORT.md` for verification. Completion does not
authorize Increment 2.

### Increment 2 — Reference catalogs

Implemented on 2026-11-18. See [`INCREMENT-2-REPORT.md`](INCREMENT-2-REPORT.md) for
delivered behavior, verification and remaining backend dependencies.

Tasks: paginated location/carrier lists, supported filters, creation forms, tenant visibility, reusable selectors for shipment/leg forms; test records beyond first page. Use temporary ID fallback only when labels cannot be resolved; request backend batch reference resolution or equivalent embedded summaries as a separate P1 task.

Done when a dispatcher can create/select both record types without manually entering UUIDs, including beyond first page, and customer cannot create records.

### Increment 3 — Shipments

Implemented on 2026-11-18. See [`INCREMENT-3-REPORT.md`](INCREMENT-3-REPORT.md) for
delivered behavior, verification and remaining backend dependencies.

Tasks: `/shipments` paginated list and URL filters (exact reference/status only as supported), `/shipments/new` DRAFT creation, `/shipments/:id` detail, metadata PATCH, customer read-only view, loading/empty/error states, ownership-aware access and deep links.

Done when saved drafts survive reload, tenant isolation is respected, and no UI implies nonexistent fields or delete endpoints.

### Increment 4 — Legs, route and lifecycle

Implemented on 2026-11-19. See [`INCREMENT-4-REPORT.md`](INCREMENT-4-REPORT.md) for
delivered behavior, verification and remaining backend dependencies.

Tasks: ROAD/AIR sequential leg creation/editing; carrier assignment with mode checks; planned/actual dates; textual route visualization; explicit shipment and leg transition commands; cancellation confirmations; paginated event history. The backend's route constraints are authoritative. Do not offer drag-and-drop reorder after planning. Shipment creation and leg creation are non-atomic; preserve partial progress on failure.

Done when ROAD → AIR → ROAD can progress through valid statuses to completed shipment; disconnected routes, invalid chronology, mismatched carriers, invalid status jumps and premature completion fail safely; form drafts remain intact on errors.

### Increment 5 — Realtime

Implemented on 2026-11-19. See [`INCREMENT-5-REPORT.md`](INCREMENT-5-REPORT.md) for
delivered behavior, verification and remaining delivery limitations.

Tasks: one Socket.IO client per active tab; auth via `auth.accessToken`; subscribe to visible shipment, await acknowledgement, then REST refetch; invalidate relevant query keys on four events (`shipment:updated`, `shipment:status_changed`, `leg:updated`, `leg:status_changed`); reconnect/re-auth on token refresh; coalesce duplicate invalidations; unsubscribe on navigation/logout. Provide REST fallback and clear connection indicator.

Done when two sessions converge on confirmed changes, reconnect resynchronizes, and no UI claims that the entire shipment list is live. Socket events never replace REST source of truth.

### Increment 6 — Administration

Implemented on 2026-11-19. See [`INCREMENT-6-REPORT.md`](INCREMENT-6-REPORT.md) for
delivered behavior, verification and the remaining organization-discovery dependency.

Tasks: `/users` list/create for admins, `/profile` read-only identity/logout, explicit global-admin organization context. Do not build a fake organization selector from incomplete user/shipment data: organization discovery is a backend P1 dependency for full global-admin experience.

Done when company admin cannot create `super_admin` or access another tenant, dispatcher/customer have no user administration, and global admin creates under explicitly chosen organization.

### Increment 7 — Verification and DEV deployment

Release tooling implemented on 2026-11-20. See [`INCREMENT-7-REPORT.md`](INCREMENT-7-REPORT.md)
for CI, deployment and browser acceptance status.

DEV CI policy updated with user approval on 2026-11-21: automatic code, contract,
unit/component, build and image smoke checks gate publication. Full browser E2E runs
only through manual dispatch with **Run HTTPS browser E2E** enabled. See [CI.md](CI.md).

Tasks: add frontend CI for lint, typecheck, tests, build, contract drift and Playwright; run against dedicated LOCAL/CI backend/test tenants; verify target browsers (Chromium, Firefox, WebKit plus manual/target-version Edge/Opera and 2022 baselines); build frontend image; extend Caddy/Compose with same-origin `/api/v1` and `/socket.io` routing, HTTPS cookies, SPA deep-link fallback and correct missing-asset behavior; document image compatibility, rollback, diagnostics and smoke tests.

Done when end-to-end company pilot passes on DEV with HTTPS and Socket.IO, security boundaries hold, and frontend/backend version pairing and rollback are documented. Do not run destructive E2E fixtures on DEV/PROD.

### Increment 8 — Explicitly deferred product expansions

Only after separate backend contracts/tests: OpenRouteService road geometry (not automatically truck-valid), AeroDataBox flight association/status, live position ingestion/history and map, persistent notification inbox, aggregate dashboard metrics, richer admin/account lifecycle. Do not surface unavailable actions in MVP.

## 5. Backend dependencies and priority

- P0: same-origin browser proxy (infrastructure prerequisite).
- P1: bounded authorized reference resolution by IDs or embedded DTO summaries; organization details/list for global admin; paginated name search; stable business-rule reason codes.
- P2: safe actor names in history; version/ETag optimistic concurrency; atomic route restructuring.
- Later: reference update/archive, user edit/deactivation, password recovery/invitations and global-admin provisioning workflow.

For a private company pilot, increments 1–4 plus essential user creation from increment 6 may suffice, with clearly documented reference label fallbacks. For a full release exposing `super_admin`, organization discovery must be implemented first.

## 6. Test matrix (run incrementally)

1. Signup/login, duplicate email, 429, refresh across multiple tabs, token expiry, logout and stale-response prevention.
2. Four roles, two organizations, forbidden deep links, global owner context and protected query-cache isolation.
3. Pagination beyond 100 reference records and beyond 20 legs/events; exact filters and URL state.
4. ROAD/AIR/ROAD lifecycle, invalid routes, carrier mismatch, duplicate reference/sequence, cancellation, terminal restrictions and history.
5. Dirty forms vs remote updates; network ambiguity must not duplicate mutations.
6. UTC/offset and DST boundaries, translations for four locales, Ant Design localization, accessibility and mobile detail views.
7. Socket subscribe acknowledgement, reconnect, JWT expiry, fallback refresh and no duplicate actions.
8. Five target browsers at agreed baseline versions, plus current stable versions; verify auth coordination fallback, CSS, date controls and WebSocket/polling.
9. HTTPS cookies, Host/Origin, API/socket routing, SPA deep links, missing JS asset status, and non-HTML API errors.

## 7. How to work with Codex

- Give Codex this roadmap, original `FRONTEND-PLAN.md`, current backend `openapi.yaml`, and the relevant backend docs/source in its workspace. This plan alone does not grant Codex access to another repository.
- At the beginning of each increment, ask Codex to inspect current repository state, propose a file-level task list, and identify any missing backend contracts.
- Implement only the approved increment. Require tests, typecheck, lint and a concise report of changed files, executed commands, risks and unfinished dependencies.
- Keep API contracts and role/tenant behavior synchronized with backend. Ask before changing backend, authentication design, dependency baseline or deployment topology.
- Review and commit each increment before starting the next.

### Starter instruction for Codex

> You are implementing the MTMS frontend in a separate `mtms-frontend` repository. Read `MTMS-FRONTEND-IMPLEMENTATION-PLAN.md` and `FRONTEND-PLAN.md` first. Inspect the existing backend OpenAPI contract and relevant source before writing API integration code. Start with **Increment 0 only**: confirm API/permission coverage, verify dependencies against Chrome 100, Edge 100, Firefox 100, Safari 15.4 and Opera 86, propose wireframes and architecture decisions, and report backend API gaps. Do not modify the backend or start Increment 1 without approval. All user-facing strings must be localizable into en/de/es/ru; code and technical documentation must be in English.

## 8. Decision log / open items

Confirmed: stack, Ant Design, modern corporate UI, four languages, separate repository, approximate 2022 browser baseline.

Working defaults pending explicit approval: English default locale; light theme first; desktop-first with responsive views; explicit display time zone; no public SEO/SSR requirement. Exact pinned dependency versions, branding, and target browser/OS test environment are to be verified during Increment 0.
