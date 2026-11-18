# Increment 3 — Shipments

Date: 2026-11-18.

## Delivered screens

- `/shipments`: a paginated list, status filter and exact case-sensitive reference
  filter. URL state survives reload/back/forward, and applying filters resets the
  page. Global administrators may select a known organization UUID; company roles
  never send an organization override. Empty, loading, failed and invalid-filter
  states have translated feedback and explicit recovery.
- `/shipments/new`: draft creation for global/company administrators and dispatchers.
  Reference, origin, destination and optional description follow the backend schema.
  Endpoints use the existing paginated location selectors, including later pages.
  Global creation has an explicit owner; changing that owner clears endpoint choices
  while preserving other draft fields. The backend assigns status/creator/timestamps.
- `/shipments/:id`: details with current status, endpoint labels/IDs, description,
  owner, creator ID and timestamps in the selected display time zone. Invalid IDs
  do not initiate a detail request. Foreign and missing records use the same unavailable
  view, without revealing shipment fields. Customers have read-only lists/details;
  a customer create deep link leads to the existing forbidden view.

The navigation highlights Shipments on both create and detail routes. All new text
and field validation are available in English, German, Spanish and Russian. The
existing Ant Design theme, workspace landing page and responsibility-based structure
are preserved. Tables scroll within their cards on narrow screens, and long reference
headings wrap instead of widening the page.

## Editing and data correctness

Metadata editing uses a separate snapshot of the record taken when the editor opens.
Background detail updates do not reinitialize the form. Detected changes display a
translated warning; closing/reopening uses the latest snapshot. Submission sends only
fields changed from the editing baseline. Empty descriptions become explicit `null`;
omitted/unchanged descriptions are not sent. An unchanged form does not issue PATCH.

The editable schema deliberately excludes status and organization. Metadata remains
editable in terminal statuses subject to backend route validation. No lifecycle,
leg, event-history, deletion, cargo/vehicle/document or tracking features were added.
Conflict, business-rule and network errors preserve the form. Double submissions
are blocked, and uncertain writes are not automatically retried. Leaving a pending
create screen prevents its later response from redirecting the user back to details.

Location display uses one bounded catalog page of at most 100 records and other
authorized catalog pages already in the current actor/session cache. It never treats
that subset as complete or scans the entire catalog. Available labels are shown;
unresolved references retain their IDs. A selected later-page record can be labelled
from its cached page until reload; a deep link may require the fallback again.

Confirmed mutations seed the detail cache with the backend response and invalidate
shipment lists across organization scopes for the current session. Query keys include
session generation, actor, role, actor organization, resource, scope and parameters.
Queries consume abort signals; existing session reset/cancellation and late-response
fencing remain authoritative. Credentials and protected data are never persisted.

## Files and boundaries

- `services/shipmentsService.ts` provides typed list/get/create/update transport.
  `services/shipmentSchemas.ts` validates inputs and builds minimal metadata patches.
- `queries/shipmentQueries.ts` owns server state and invalidation;
  `queries/useLocationLabels.ts` resolves available reference labels.
- `containers/shipments` orchestrates list/create/detail/edit workflows;
  `components/shipments` receives data, form instances, rules, controls and callbacks.
- `app` injects the shipment service constructed in `main.tsx` and declares lazy routes.
  Shared interfaces/generated DTO aliases and constants stay in their existing layers.
- Pagination constants/schema, URL-list state and private-key construction are reused
  across catalogs and shipments. The former `useCatalogFilters` became `useListFilters`.
  The generic validation-message mapper moved from auth schemas into `utils/formValidation`;
  authentication rules and behavior are unchanged.
- Reference selectors now retain the newly selected label when an original selected
  record was supplied. Their pager's Enter key changes pages without submitting the
  containing form; dropdowns remain inside their parent for dialog focus behavior.

Existing backend shipment routes, validation, services, tenant selection and migrations
were inspected read-only. The supplied backend OpenAPI matches the pinned snapshot;
no backend code, contract, dependency or deployment changes were made. Production
services use the existing authenticated Axios factory. The `/users/me` bootstrap/tab
policy and session storage/coordination mechanisms remain unchanged.

The E2E harness mounts existing shipment services/migrations in its own disposable
database. Fixtures include two organizations, 45 drafts, one foreign draft and a
completed shipment with one completed leg so the backend can validate metadata edits
against a valid route. These fixtures do not expose frontend leg/lifecycle workflows.

## Verification

| Check                                                            | Result                                                                        |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Unit/component suite                                             | 164 tests in 16 files passed                                                  |
| Shipment schema/screen tests after final ID/UI adjustments       | 25 focused tests passed                                                       |
| TypeScript                                                       | Passed                                                                        |
| ESLint, including layer restrictions                             | Passed                                                                        |
| Production build                                                 | Passed                                                                        |
| OpenAPI provenance/generated types and supplied backend contract | Passed; no contract changes                                                   |
| Chromium with isolated real backend                              | 5 shipment scenarios passed; 3 catalog and 5 auth regression scenarios passed |
| Firefox with isolated real backend                               | 5 shipment scenarios passed                                                   |
| Linux WebKit with isolated real backend                          | 5 shipment scenarios passed                                                   |

Coverage includes later-page endpoint selection, reload persistence with a fresh
query cache, exact filters/URL state, uppercase detail UUIDs, minimal PATCH/null
semantics, business/network errors, unchanged edits, preserved drafts during remote
updates, pending-create navigation, ownership changes, customer restrictions and
invalid/foreign/missing deep links. Real-backend checks verify that customer writes
receive 403 and terminal shipment metadata edits preserve status.

The final full unit run passed without simultaneous build work; a preceding parallel
run hit one existing catalog test's 15-second timeout. Its limits were not increased.
Browser results include reruns after targeting the visible selector wrapper instead
of its hidden search input and waiting for paginated responses. No automatic test
retries or arbitrary sleeps were added. All five shipment scenarios passed in
Chromium, Firefox and Linux WebKit.

Changed-file formatting and diff whitespace checks passed. The temporary WebKit
server was stopped, and no labelled E2E database containers remained after cleanup.

## Remaining limitations

The backend has no bounded reference-by-ID/batch-resolution API, organization directory
or arbitrary reference-name search. Global organization choice still uses a known
UUID, and unresolved location names use an explicit ID fallback. These are existing
backend dependencies, not fabricated frontend endpoints.

There is no version/ETag precondition in the backend. Minimal PATCH preserves unedited
fields, and detected remote changes are reported, but concurrent edits of the same
field can still overwrite each other. No unsupported optimistic-locking guarantee is
made. Realtime delivery, legs, lifecycle actions and event history remain future increments.

No newer browser APIs or dependency changes were introduced. The implementation uses
existing URLSearchParams, promises, AbortController, Intl date formatting, DOM parent/key
handling and CSS Grid/flex/overflow wrapping within the declared baselines. Vite's
JavaScript/CSS targets remain unchanged. Current Playwright engines are regression
evidence; exact Chrome 100, Edge 100, Firefox 100, Safari 15.4 and Opera 86 are not
certified by those runs. Native macOS 14 WebKit retains its existing controller
limitation, so WebKit uses the documented matching Linux Playwright server.

Existing build warnings remain for Zod annotation comments and a shared chunk of
approximately 917.8 kB minified / 302.0 kB gzip. No commit or deployment was performed.
Increment 4 has not been started.
