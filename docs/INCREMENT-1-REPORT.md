# Increment 1 — application shell and authentication

Date: 2026-11-16. Scope: Increment 1 only. Local implementation is complete; the
verification table below distinguishes executed checks from outstanding environment
acceptance. Increment 2 and deployment have not been started.

Architecture note (2026-11-17): directory layouts and paths below describe the original
proposal/delivery. The approved replacement architecture is documented in
[ARCHITECTURE-REFACTOR-PLAN.md](ARCHITECTURE-REFACTOR-PLAN.md). The migration was approved on 2026-11-17 and implemented; see
[the refactor report](ARCHITECTURE-REFACTOR-REPORT.md). Historical verification results
below describe the original delivery.

## Delivered changes

- Initialized a strict React/TypeScript/Vite application with exact dependency pins,
  lint/format/typecheck scripts, Vitest/Testing Library and Playwright configuration.
- Added a responsive Ant Design corporate light theme, desktop/sidebar and narrow
  layouts, login/company signup, authenticated identity/preferences workspace and
  protected/public/forbidden/not-found/error routing. Undelivered modules are not
  exposed as empty or misleading navigation items.
- Added complete English/default, German, Spanish and Russian shell/auth/error/form
  resources, key/interpolation parity tests, localized accessibility labels and Ant
  Design/Day.js locale coordination. Language and display zone are separate preferences;
  the initial explicit display zone is UTC.
- Pinned the existing backend OpenAPI 3.1 contract, recorded provenance and generated
  HTTP types. Added deterministic regeneration and optional upstream drift checking.
- Added same-origin Axios transports, credentials, JSON auth requests, empty 204 support,
  safe structured error/validation/Retry-After handling, cancellation, one auth replay
  after a definitive 401 and stale-account request/response fencing.
- Added login, new-company signup, refresh restoration, current-user reconciliation,
  logout, cross-tab cookie-operation serialization and permission/cache boundaries.
- Added a disposable real-backend E2E harness that imports the existing backend source
  read-only and operates on its own temporary PostgreSQL container. It never loads the
  backend's `.env`, modifies source/build files, or accesses its configured databases.

The workspace displays the current user and organization UUID. There is no organization
name/directory API after login, so the interface does not invent one. Role capabilities
come from the current API user, not decoded JWT claims. Full user administration,
profile page, catalogs, shipments, legs and realtime subscription UI remain later work.

## Toolchain decisions

> Superseded on 2026-12-09: `tools/dev-tools` and `setup:tools` were removed in favor of
> a TypeScript 6 alias in the root package. See the README. The text below is historical.

The application compiler is **TypeScript 7.0.2**. Initial installation exposed two
upstream peer constraints: `openapi-typescript@7.13.0` requires `typescript:^5.x`, and
`typescript-eslint@8.73.0` requires `>=4.8.4 <6.1.0`. These tools and TypeScript 5.9.3
are isolated in `tools/dev-tools` with a separate lockfile. They do not select the app's
compiler or enter its browser bundle. Both final dependency trees satisfy their peers;
no forced install, peer override or legacy-peer-deps mode is used.

The application compiler supersedes the original Increment 0 candidate; isolating
compiler-API consumers preserves their supported peers. ESLint was updated to 10.15.0 and typescript-eslint to 8.73.0 to
resolve the dependency audit findings. Other runtime choices retain the reviewed
Increment 0 baseline: React 18.3.1, Ant Design 5.29.3, Vite 7.3.8 and Router 7.18.5.

Install from a clean checkout with `npm ci` followed by `npm run setup:tools`.
`.npmrc` requires strict peer resolution and exact saves. `npm ls` was used to verify
that the application resolves TypeScript 7 while tool consumers resolve TypeScript 5.

## Session architecture and a browser finding

Access JWTs remain in module memory. The backend controls the HttpOnly refresh cookie;
no credential is stored in localStorage, sessionStorage, IndexedDB, URLs or query keys.
A per-tab promise coalesces refresh callers; a native exclusive Web Lock serializes
bootstrap/refresh/login/signup/logout across tabs. Generation/epoch checks reject old
identity responses and prevent an old action from being sent with a new account token.
Permission/account/logout changes cancel and clear protected query data.

Real Firefox tests exposed false in-flight blocks after lock handoff. Diagnostics
were consistent with stale cross-process localStorage visibility. Treating that hint
as authoritative was therefore unsafe for reliable restoration. The implementation now commits only
**non-sensitive coordination metadata** to IndexedDB before any cookie-changing POST,
reads committed metadata under the next Web Lock, and uses BroadcastChannel/storage
notifications to prompt revalidation. localStorage is a notification/migration hint,
not the authoritative transaction state. Protected transport responses also reconcile
committed metadata before entering a potentially changed session.

Unknown cookie-request outcomes and closed operation owners retain a durable marker;
no tab steals the lock or blindly rotates again. The UI gives explicit recovery steps.
Failed logout immediately clears local protected data but does not claim confirmed
server revocation. Only logout 204 confirms it; logout 401 can mean malformed/duplicate
cookies and therefore also remains unconfirmed. See README for recovery limitations.

No shipment Socket.IO connection is opened. The memory-token/generation/subscription
interfaces are available for the separately approved realtime increment.

## Main file groups

| Files                                                         | Responsibility                                                                          |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `package.json`, both lockfiles, `tools/dev-tools/`            | Application/compiler and isolated development tools                                     |
| `vite.config.ts`, `tsconfig.*.json`, lint/format/test configs | Build targets, strict browser/Node checks and verification commands                     |
| `docs/contracts/`, `scripts/*api*.mjs`, `src/api/generated/`  | Reviewed contract, provenance, deterministic type generation and drift checking         |
| `src/api/`                                                    | HTTP/auth transports, generated aliases, normalized errors, scoped query key convention |
| `src/modules/auth/session/`                                   | State machine, native lock/bus, transactional metadata, React session binding           |
| `src/modules/auth/pages/`, `schemas.ts`                       | Backend-aligned auth forms and localized validation                                     |
| `src/app/`, `src/shared/`                                     | Router/providers/layouts/theme, preferences, translations, permissions and shared UI    |
| `tests/unit/`, `tests/integration/`                           | Behavioral validation, localization, race/error/cache isolation coverage                |
| `scripts/e2e-backend.mjs`, `tests/e2e/`                       | Real-source auth API, isolated test database and browser journeys                       |
| `README.md`, this report                                      | Installation, local proxy/session recovery, verification and handoff                    |

Backend baseline: commit `7a23a14953f1bc2713ef5121ec9dd8bc19958ac3`, contract SHA-256
`36b00bf40d5cd997ef0dc65e83a45e13b4495c88d3d777d6128b9a82b321c7e8`.
The backend working tree retains its pre-existing untracked `docs/FRONTEND-PLAN.md`;
no backend tracked/source files were changed. No Git commits or deployments were made.

## Executed verification

| Check                                     | Result                                                   |
| ----------------------------------------- | -------------------------------------------------------- |
| TypeScript application/config/test checks | Passed with TypeScript 7.0.2                             |
| ESLint with zero warnings                 | Passed                                                   |
| Prettier check                            | Passed                                                   |
| Vitest / Testing Library                  | 113 tests passed in 10 files                             |
| API provenance/generated output           | Passed; supplied adjacent backend contract also matches  |
| Dependency peer trees                     | Both application and isolated tool trees valid           |
| npm security audits                       | Zero reported vulnerabilities in both trees              |
| Production build                          | Passed; non-failing warnings recorded below              |
| Chromium real-backend E2E                 | 5 passed on the real isolated backend                    |
| Firefox real-backend E2E                  | 5 passed after the transactional coordination correction |
| WebKit real-backend E2E                   | 5 passed with Linux WebKit 27.2 (revision 2388)          |

The five browser journeys cover company signup, HttpOnly cookie attributes, reload,
three rounds of simultaneous shared-cookie two-tab restoration, server revocation of
an old access JWT, four roles/two organizations/account switches, all four language
preferences and reload, keyboard password controls, a 390 px layout, missing/protected
deep links, closing a refresh-owning tab and reload fail-closed behavior, real 409/401,
and actual 429/Retry-After responses. Each engine gets a new backend process/database;
auth rate limiting is not bypassed. Blank-form and synthetic-account screenshots were
inspected; credential traces/videos and automatic failure screenshots are disabled.

Run the commands in README. `test:e2e:all` starts each engine sequentially to preserve
real rate-limit behavior. The API web-server fixture sends SIGTERM with a 15-second grace period so the
harness can remove its own uniquely labelled container. Database pool cleanup is
bounded. A further short real-browser run verified automatic cleanup, followed by
an explicit check that no owned fixture containers or listening QA ports remained.

## Compatibility and remaining acceptance items

Explicit JavaScript and CSS targets are Chrome 100/Edge 100/Firefox 100/Safari 15.4;
Opera 86 remains an explicit branded-browser target. The module-preload polyfill is
retained. Application CSS avoids required newer selectors/color functions/container
queries, and the session uses browser primitives available at the declared baselines.

| Target           | Evidence / limit                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Chromium         | Installed Playwright Chromium 159; historical Chrome 100 not available locally                                                                         |
| Firefox          | Installed Playwright Firefox 159; historical branded Firefox 100 not available locally                                                                 |
| Safari/WebKit    | Linux WebKit 27.2 (revision 2388) passed; frozen macOS 14 build 2251 could not initialize; neither is branded Safari 15.4/current Safari certification |
| Edge / Opera     | Exact branded versions 100 / 86 and current branded manual runs were not executed                                                                      |
| HTTPS deployment | LOCAL cookie/proxy behavior verified; DEV/PROD Secure-cookie/Caddy behavior belongs to deployment acceptance                                           |

Native macOS 14 WebKit failed before application navigation with
`Page.overrideSetting: Unknown setting: PushAPIEnabled`, matching the documented
[Playwright platform issue](https://github.com/microsoft/playwright/issues/42964).
The successful run used the unchanged Playwright 1.65.1 controller and matching
Linux browser in `mcr.microsoft.com/playwright:v1.65.1-noble`, image digest
`sha256:1507cbfc550a63a6b7396791ca4f00df17beb56342d2447b3f106c306f525579`.
Its server was loopback-only, with a read-only mount of installed test libraries;
frontend/backend files and the host OS were not altered for this workaround. See
README for the optional remote WebKit endpoint workflow. All owned running QA
containers and preview/API servers were stopped after verification.

Browser/OS VM or browser-service access is still required for exact-baseline acceptance.
No user-agent override or Playwright project label is presented as that evidence.
Passing local automation does not waive the specified browser requirements.

Production build warnings: the main shared UI/runtime chunk is about 890 kB minified
(293 kB gzip), despite route-level lazy loading; further vendor splitting/performance
budgeting remains useful before broad release. Rollup also removes misplaced pure
annotations in third-party Zod comments. Neither warning prevents a working build;
warning limits were not raised to conceal them.

Product/backend gaps from Increment 0 remain unchanged: organization discovery/details,
authorized reference-label resolution, scalable catalog name search, business reason
codes and richer account lifecycle need separate contracts/increments. None was silently
implemented here. The next action is review of Increment 1, not automatic work on
Increment 2 or deployment.
