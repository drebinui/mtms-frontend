# Increment 6 — Administration

Date: 2026-11-19.

## Delivered behavior

`/users` lists users with server pagination, exact case-insensitive email filtering,
role filtering and refresh. Supported filters and pagination survive navigation and
reload through the URL. Invalid parameters show a reset action without sending an
invalid request. Names, roles, IDs, email and creation/update times are displayed;
dates use the existing time-zone preference. The table scrolls within its container
on narrow screens.

Company administrators see their own organization and can create `admin`, `dispatcher`
or `customer` accounts. Their list requests and creation payloads omit organization
overrides. The company creation schema rejects both `super_admin` and injected
organization fields. The backend remains authoritative for tenant isolation and
authorization. Company administrators may still read a global administrator record
that belongs to their company, as permitted by the backend.

Global administrators can list all users or filter by a known organization UUID.
The UI always identifies the current list scope. Creation requires an explicit
organization UUID and supports all four backend roles. A specific list scope
prefills the form; all-organizations scope leaves ownership blank. The actor's own
organization is never silently used as the creation owner. Unknown organizations
produce the backend's error while preserving the draft.

Creation validates the existing backend fields and limits. Email and names are
normalized, while password whitespace is preserved. Conflicting emails and other
errors retain input for correction; duplicate submissions and automatic POST retries
are prevented. Successful creation invalidates private user lists and reports the
created account and organization without changing the signed-in identity or promising
that the current filter/page includes the new row.

Dispatcher and customer accounts have neither user navigation nor directory requests;
direct `/users` navigation goes to the forbidden screen. `/profile` is available to
all four roles and displays only the current session identity and logout. It does not
request the directory or add an identity refetch. `/users/me` retains its existing
startup and hidden-to-visible reconciliation policy.

## Contract, architecture and session boundaries

The existing OpenAPI contract and read-only backend user routes, schemas, services
and repository were reviewed. Only the implemented `GET /users` and `POST /users`
endpoints were added to frontend transport. No backend, generated-contract or
dependency changes were needed. No user edit/delete, invitation, password reset or
organization discovery endpoints were invented.

- `services/usersService.ts` owns transport; `services/userSchemas.ts` owns supported
  filter and creation validation using the established account field schemas.
- `queries/userQueries.ts` owns private list scope and creation invalidation. Keys
  include session generation, identity, role, organization and list parameters.
- Containers orchestrate permissions, session checks, URL state and transient form
  submission. Components render through props; profile reads session state in its
  container. Providers inject the user service using the existing authenticated HTTP
  client.
- Creation deliberately avoids Query mutation variables: passwords remain in the
  transient form and HTTP request, never query/mutation caches. UI errors retain
  normalized API information rather than Axios request configuration. Successful
  active forms clear their password; closing destroys the form draft.
- Generation checks fence delayed submissions and invalidation, including callbacks
  retained across logout and signing back into the same account. Late responses do
  not repopulate a new session's cache or show a stale success notice. Definitive
  directory authorization errors hide retained rows and disable creation.
- Navigation, role labels, forms, feedback, scope explanations and profile text are
  translated into English, German, Spanish and Russian. Existing session and realtime
  implementations remain unchanged.

## Verification

- `npm test -- --maxWorkers=1`: 252 tests passed in 23 files, including 32 new user
  schema/service/navigation, directory, creation, session-safety and profile tests.
- TypeScript, ESLint, Prettier, whitespace checks and production build passed.
- `MTMS_OPENAPI_PATH=/Users/andrei/mtms-backend/docs/openapi.yaml npm run api:check`
  passed, including comparison with the supplied backend contract.

- Chromium: all 25 real-backend scenarios passed, including four new administration
  cases and 21 catalog/lifecycle/realtime/shipment/authentication regressions.
- Firefox: all four administration scenarios passed.
- Linux WebKit: all four administration scenarios passed.

Browser tests use the real existing backend with a labelled disposable PostgreSQL
container. Synthetic fixtures include two organizations, all four roles and more
than 100 company users. They verify pagination, exact email filters, normalized
creation, new-account sign-in, conflict preservation, explicit global ownership,
unknown-organization recovery, direct API authorization, read-only identity, logout
revocation, mobile overflow and the absence of extra profile identity requests.
Retries remain disabled, and no configured LOCAL/DEV/PROD database is used.

The temporary WebKit server was stopped after verification. No labelled E2E database
containers or Increment 6 QA containers remained after cleanup.

## Remaining limitations

Organization discovery is still a backend P1 dependency for the full global-admin
experience. Global administrators must obtain a valid organization UUID externally;
user/shipment pages are not used to manufacture an incomplete selector. Organization
names and account lifecycle actions remain unavailable without corresponding APIs.

No dependency or browser API upgrade was introduced. The existing Ant Design controls,
React, URL/query utilities and session APIs are reused. Vite JavaScript and CSS targets
remain Chrome/Edge/Firefox 100 and Safari 15.4, matching the Opera 86 Chromium baseline.
Current engine runs are regression evidence, not certification of historical branded
browser versions. Linux WebKit is used because the frozen macOS 14 WebKit binary
cannot initialize with this Playwright controller.

The build retains the existing Zod annotation and large-chunk warnings. The main
chunk is approximately 1,088.5 kB minified / 350.8 kB gzip. No unrelated bundle
restructuring was included.

Increment 7, backend extensions and deployment remain separate work. No commit or
application deployment is performed by this increment.
