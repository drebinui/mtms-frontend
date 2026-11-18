# Increment 2 — Reference catalogs

Date: 2026-11-18.

## Delivered behavior

`/locations` and `/carriers` are available from the authenticated navigation. Both
screens use server pagination, offer page sizes up to the backend maximum of 100,
and keep filters and pagination in the URL. Applying filters resets the page;
reload and browser navigation restore the selected filters.

Location filters are type, two-letter country code, exact city and IATA code.
Carrier filtering uses ROAD/AIR. Name search, arbitrary sorting, record details,
update, deletion and shared-record creation are not offered because these endpoints
do not exist. Empty lists, loading, request failures and explicit retry are handled.

Admins and dispatchers can create records for their organization. Customers have
read-only catalogs. Global administrators can read across organizations or filter
by a known organization UUID; creation requires an explicit owner in the form.
Shared records and organization-owned records are labelled separately. Backend
authorization and tenant filtering remain authoritative.

Creation uses Ant Design Form and Zod with the backend's allowed fields and limits.
Country/IATA codes are normalized to uppercase, names/cities are trimmed, numeric
coordinates retain zero and enforce latitude/longitude ranges. IATA is allowed only
for airports. A conflict has a translated airport-specific explanation. Forms retain
their draft after errors, block duplicate submissions and do not automatically retry
ambiguous writes. Confirmed creation invalidates this resource's lists across cached
organization scopes for the current actor/session.

Paginated `LocationSelectContainer` and `CarrierSelectContainer` are reusable in
the future shipment/leg forms. They support later pages, location type/carrier mode
constraints, selected-record labels and explicit unresolved-ID fallback. Known labels
include visibility and identifiers to distinguish duplicate names allowed by the API.
Global pickers require an organization scope. No first-page completeness assumption
or invented reference-by-ID endpoint is used.

English, German, Spanish and Russian resources cover the new screens, form validation
and selector text. Ant Design provides the corresponding control/pagination locales.
The existing corporate theme and responsive application shell are preserved.

## Structure and API boundaries

- `services/locationsService.ts` and `services/carriersService.ts` own typed transport;
  `services/catalogSchemas.ts` owns input/filter validation. The pinned generated
  contract supplies DTOs, filters, payloads and response envelopes.
- `queries/catalogQueries.ts` owns queries, creation mutations and invalidation.
  Private keys include session generation, actor, role, actor organization, resource,
  selected scope and normalized filter/page parameters. Requests consume Query's
  abort signal; session resets cancel queries and clear protected caches.
- `containers/catalog` orchestrates screens and reference selectors. Presentation in
  `components/catalog` receives data, validation rules and callbacks. Existing layer
  import restrictions still apply.
- `app` composes routes and injects services constructed in `main.tsx`; endpoint groups
  use the existing authenticated HTTP factory. Session credentials remain outside
  TanStack Query. Account/role/organization changes also remount screen drafts.
- `hooks`, `interfaces`, `constants`, `shared/i18n` and `shared/theme` retain their
  agreed responsibilities. No parallel architecture or extra state library was added.

The HTTP client's former 403 reconciliation was removed to preserve the user's
approved session policy: `/users/me` runs after startup restoration or a hidden tab
becomes visible, with overlapping checks coalesced. Ordinary focus and forbidden
business requests do not initiate an identity request. Definitive 401 refresh/replay
and stale-response fencing remain intact.

The sibling backend source was inspected read-only, including reference routes,
schemas, services, tenant selection and pagination. Its supplied OpenAPI matches the
pinned frontend snapshot. No backend, contract, dependency or deployment changes
were made. The E2E harness now mounts the existing reference services and migrations
in its own disposable database, seeded with over 100 records per catalog, shared
records and two organizations.

## Verification

| Check                                                            | Result                                          |
| ---------------------------------------------------------------- | ----------------------------------------------- |
| Unit/component suite                                             | 139 tests in 14 files passed                    |
| Affected forms/selectors after final UI adjustments              | 9 focused component tests passed                |
| TypeScript                                                       | Passed                                          |
| ESLint, including layer import restrictions                      | Passed                                          |
| OpenAPI provenance/generated types and supplied backend contract | Passed; no contract changes                     |
| Production build                                                 | Passed                                          |
| Chromium with isolated real backend                              | 5 auth scenarios and 3 catalog scenarios passed |
| Firefox with isolated real backend                               | 5 auth scenarios and 3 catalog scenarios passed |
| Linux WebKit with isolated real backend                          | 5 auth scenarios and 3 catalog scenarios passed |

Browser results include focused reruns after dropdown focus and test synchronization
corrections. Dialog dropdowns stay inside their dialog. Pagination tests wait for
each requested page, and the combined create/reload scenario has a 75-second budget
for the remote WebKit engine. There are no automatic test retries or fixed sleeps.
Chromium's full suite passed, followed by all three catalog scenarios on the final
production build. Changed-file formatting and diff whitespace checks also passed.

The temporary WebKit server was stopped, and no labelled E2E database containers
remained after cleanup. The harness owns and removes only its disposable fixtures.

Coverage includes URL restoration, records beyond the first hundred, normalized
payloads, required global ownership, IATA conflict/draft retention, read-only customer
screens, shared/tenant visibility, cache clearing, selector paging/mode filtering and
unresolved-reference fallback. Existing auth cases also exercise simultaneous tabs,
reload, logout/revocation, four roles/account changes, localization, keyboard/narrow
layouts, interrupted refresh recovery and distinct API errors.

## Known limitations and scope

The backend still has no organization directory/details, paginated name search or
reference-by-ID/batch-resolution API. Global organization choice therefore uses a
known UUID; unresolved existing references retain a visible identifier fallback.
Reusable selectors are tested here; shipment and leg form integration belongs to
their separately approved increments.

No newer browser APIs or dependency changes were introduced. URLSearchParams, AbortController,
Intl.NumberFormat, parentElement, CSS Grid and flex gap fit the declared browser
baselines, and Vite's JavaScript/CSS targets remain unchanged. Current Playwright
engines provide regression evidence. Exact Chrome 100, Edge 100, Firefox 100,
Safari 15.4 and Opera 86 were not executed; current engine runs do not certify those
historical versions. WebKit uses the documented matching Linux Playwright server
because native macOS 14 WebKit has an existing controller protocol limitation.

Existing build warnings remain for Zod annotation comments and a large shared chunk
(approximately 905.6 kB minified / 298.7 kB gzip). No shipment, leg, realtime or user
administration increment has been started. No commit or deployment was performed.
