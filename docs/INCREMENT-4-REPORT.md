# Increment 4 — Legs, route and lifecycle

Date: 2026-11-19 (implementation began on 2026-11-18).

## Delivered behavior

The shipment detail screen now contains the full textual route, a paginated leg
list and a paginated event history. Separate URL parameters (`legs.*`, `events.*`)
preserve filters and pages independently. `leg=<UUID>` opens the fetched leg detail;
a fetched record must belong to the current shipment, including for global admins.

Global/company administrators and dispatchers can create ROAD/AIR legs, edit their
metadata, assign or clear a compatible carrier, and enter planned/actual dates.
Creation uses the owning shipment's organization, with existing shared/private
paginated reference selectors. The next sequence defaults to the largest saved
sequence plus one, including cancelled legs. Gaps are allowed; duplicate sequence
numbers remain reserved even after cancellation. Sequence editing is available
only for draft shipments. Actual dates are edited after creation, matching the API.

Date entry explicitly uses UTC with a preview in the selected display time zone.
The existing Ant Design picker is generated with UTC date creation and strict UTC
manual parsing; a browser's local daylight-saving gap cannot shift typed clock
fields. Saved instants display in the chosen IANA time zone, independently of the
browser zone or location's city. Nullable carrier/date fields support clearing.

Shipment actions explicitly follow DRAFT → PLANNED → IN_PROGRESS → COMPLETED.
Leg actions follow PENDING → READY → IN_PROGRESS → COMPLETED. Cancellation requires
confirmation and is final. Completing all legs never automatically advances the
shipment. A terminal shipment locks all leg writes; terminal leg metadata/carrier
can still be edited while its parent remains open, as allowed by the backend.

The history uses the backend's oldest-first ordering and all five supported event
types. It shows normalized from/to values, optional command comments, timestamps,
leg numbers/IDs and author IDs (or system). Carrier assignment and leg status use
`POST /legs/:id/events`; metadata uses minimal PATCH, and shipment transitions use
its status PATCH. No free-form event/comment endpoint is implied.

## Data correctness and boundaries

The route query reads every unfiltered page of legs, independently of list filters
and visible pagination. Planning/completion gates and route previews use this full
collection. Detectable pagination changes, duplicate IDs, incomplete counts or
foreign parent IDs reject the assembled route. Missing planned dates do not reset
the latest known time when validating chronology. Cancelled legs are excluded from
connections and completion, but included in sequence uniqueness.

Client checks explain disconnected routes, chronology problems and incomplete legs.
The backend remains authoritative and validates writes transactionally. After
planning, edits and cancellations must preserve a valid full route. There is no
drag-and-drop or invented atomic reorder operation. Each leg is saved independently;
later failures preserve already saved legs and keep the current form/comment draft.
Pending guards prevent duplicate writes; ambiguous failed mutations are not retried
automatically.

Query caches are scoped to session generation, actor, role and organization. Writes
invalidate the parent detail/list, route, leg list and event history; explicit leg
commands also refetch its detail. Responses from an old session do not repopulate
protected caches or perform post-save navigation. Access tokens remain outside
TanStack Query. The existing authentication bootstrap/visibility behavior is unchanged.

The responsibility-based structure is retained: services own transport and route
rules, queries own server state, containers coordinate workflows, and components
receive data/callbacks. All added interface and validation text is translated into
English, German, Spanish and Russian. No dependency or backend changes were made.

## Implementation map

| Area                 | Main files                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| API and rules        | `services/legsService.ts`, `legSchemas.ts`, `routeRules.ts`, `shipmentHistory.ts`; shipment status/history transport in `shipmentsService.ts` |
| Server state         | `queries/operationsQueries.ts`, `useCarrierLabels.ts` and existing private query keys                                                         |
| Screen workflows     | `containers/operations/` embedded in `ShipmentDetailContainer.tsx`                                                                            |
| Presentation         | `components/operations/` and the existing shipment detail view                                                                                |
| UTC controls         | `shared/dates/utc.ts`, `shared/ui/UtcDateInput.tsx`                                                                                           |
| Contracts and wiring | Generated-type aliases, `interfaces/operations.ts`, operation constants, service context/provider and `main.tsx`                              |
| Tests                | `tests/unit/operations.test.ts`, `tests/integration/operations.test.tsx`, `tests/e2e/operations-lifecycle.spec.ts` and shared fixture helpers |

Source paths above are relative to `src/`. The frontend E2E harness mounts the
existing backend leg service in its disposable test application; backend source is
loaded read-only.

## Verification

- `npm test -- --maxWorkers=1`: 199 tests passed in 18 files, including 35 new
  operations tests. The complete run was sequential and separate from builds.
- TypeScript, ESLint and contract provenance/drift checks passed. No API snapshot
  or generated contract changes were needed.
- Chromium: all 17 real-backend scenarios passed (4 lifecycle/route, 5 shipment,
  3 catalog and 5 authentication scenarios).
- Firefox: all 9 lifecycle/route and shipment scenarios passed.
- Linux WebKit: all 9 lifecycle/route and shipment scenarios passed across focused
  verification runs. The final lifecycle/list rerun passed both scenarios on a
  fresh disposable database.

Formatting and diff whitespace checks passed. The temporary WebKit server was
stopped, and no labelled E2E database or Increment 4 QA containers remained after
cleanup.

Coverage includes multi-page route assembly beyond 100 records, independent URL
filter scopes, off-page pending legs blocking completion, sequence reservations,
planned/actual chronology, offset/null semantics, UTC parsing across DST changes,
minimal PATCH, explicit commands, preserved input after errors, pending guards,
terminal/customer restrictions, foreign parent links and session-generation fences.

An earlier run concurrent with other verification hit DOM-query timeouts in two
screens. An explicit wait was added for the large 21-leg fixture; the existing
shipment test was unchanged and passed in the complete sequential run. Ant Design's
constant test-only dialog ID also required scoping modal tests by their own titles.
Browser selector and event-status expectations were corrected against the actual
Ant Design DOM and backend's HTTP 201 event responses. No automatic retries or
arbitrary sleeps were added. The reference selector helper waits for its popup
animation to finish before checking that its target option is in the viewport.
Drawer/modal helpers also await their opening animations before acting on controls.
The large 21-leg browser fixture has an explicit readiness wait. The long lifecycle
journey and global metadata journey use larger total budgets only in remote WebKit;
its first lifecycle run reached the successful completion response at the old
three-minute deadline. These changes preserve every behavioral assertion.

## Remaining limitations

The API has no route snapshot token, ETag or write precondition. Equal-count edits
between pagination requests cannot always be detected; the assembled route is an
advisory view, and server validation decides each write. Concurrent edits of the
same field can still overwrite one another. Minimal PATCH avoids sending unrelated
fields and detected remote edits are reported without resetting the form.

There is still no reference-by-ID/batch-label endpoint or organization directory.
Reference labels use bounded lists and cached pages; unresolved references retain
an explicit UUID fallback. Event authors use IDs rather than an unauthorized users
directory request. No airport zone, map geometry, tracking or flight status is inferred.

The implementation uses existing Date/Intl, URLSearchParams, AbortController and
CSS flex/overflow behavior within the declared browser baselines. No newer browser
API was introduced. Current Playwright engines provide regression evidence; exact
Chrome 100, Edge 100, Firefox 100, Safari 15.4 and Opera 86 require release acceptance
on those versions. Native macOS 14 WebKit retains its documented controller issue;
the matching Linux Playwright server is available for WebKit checks.

The production build retains the existing Zod annotation and large shared-chunk
warnings (approximately 937.9 kB minified / 307.2 kB gzip). These do not prevent
the build.

Realtime remains Increment 5 and has not been started. No commit or deployment is
performed by this increment.
