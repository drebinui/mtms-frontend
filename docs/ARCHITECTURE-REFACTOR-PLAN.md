# Frontend responsibility-based architecture refactor

Date: 2026-11-17.
Status: approved by the user on 2026-11-17 and implemented. See
[ARCHITECTURE-REFACTOR-REPORT.md](ARCHITECTURE-REFACTOR-REPORT.md) for executed checks
and environment limitations. The checklist below records the approved scope.

## 1. Scope and difficulty

Replace the current `app/api/modules/shared` organization with explicit containers,
presentation, services, queries and supporting layers. Preserve the delivered
Increment 1 behavior, backend contract, dependencies, browser targets and visual
design. This is a structural refactor of Increment 1, not Increment 2.

Overall difficulty is **moderate**. File moves and import updates are low difficulty;
separating screen orchestration from presentation and checking session integration
are moderate difficulty. The existing session manager has 421 lines and coordinates
several asynchronous security boundaries. Rewriting its state machine would be a
separate, higher-risk task and is excluded from this proposal.

The proposal includes clearer service boundaries, explicit component props and
centralized shared constants. It does not promise that moving the session manager
will simplify its internal algorithm. Preserve its state names and transitions,
generation/epoch fencing, operation ordering, locking and durable metadata semantics.

No React/Ant Design upgrades, new libraries, token-storage changes, backend changes,
new endpoints, new business screens, deployment or commits are included.

## 2. Directory responsibilities

| Directory    | Responsibility and boundary                                                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`        | Composition root, router, providers and lifecycle wiring. Create shared service instances outside component renders.                                                                                                     |
| `containers` | Screen or layout orchestration: session/query hooks, business actions, navigation and state connecting a view to services.                                                                                               |
| `components` | Application-specific presentation. Receive data and callbacks via props; local UI state, translation, focus and disclosure behavior are allowed. No API calls, query hooks, session subscriptions or business workflows. |
| `services`   | API transport, endpoint operations, session coordination and React-independent business logic. Use separate `.ts` files per responsibility/domain; no one-file-per-endpoint scaffolding.                                 |
| `queries`    | QueryClient configuration, query keys, query/mutation hooks and cache invalidation. Services do not import this layer.                                                                                                   |
| `hooks`      | Other useful custom React hooks. Extract when reuse or a distinct responsibility justifies it, not for every function.                                                                                                   |
| `interfaces` | Shared TypeScript types/contracts and generated OpenAPI types. Single-component props remain next to that component. No executable business logic.                                                                       |
| `constants`  | Centralize named API paths, routes, storage keys, timings, limits and shared static configuration as far as practical, grouped in a few files. Do not export secrets, render-time values or every incidental literal.    |
| `utils`      | Small, generally useful functions without side effects that have no more specific owner. Do not move date/navigation/permission helpers out of their established shared areas.                                           |
| `realtime`   | Socket lifecycle and synchronization, when the realtime increment is separately approved.                                                                                                                                |
| `shared`     | Keep `dates`, `i18n`, `navigation`, `permissions`, `theme`, and universal `ui`.                                                                                                                                          |

Universal UI belongs in `shared/ui` based on purpose, not number of usages. Examples:
password input, loading display and a generic error display. Application-specific
forms, workspace views and session notices belong in `components` even if reused.
Do not wrap Ant Design components without adding useful behavior or styling.

Theme tokens stay in `shared/theme`; translation resources stay in `shared/i18n`;
generated enum literals stay generated. Shared application values such as supported
locale codes and time zone choices may move to `constants/preferences.ts`, while
translation/date behavior stays in its existing shared owner. Keep those constants
independent of the modules that consume them to avoid circular imports.

Do not create empty future domain files or directories. Use domain subdirectories in
containers/components when helpful; start services and hooks with descriptive files.
Use PascalCase for React component files, camelCase for new service/hook/utility files
and `use` prefixes for hooks. Do not rename unaffected shared files just for style.

## 3. Target layout for the existing functionality

The following is a destination map, not a requirement to create placeholder files.

```text
src/
  main.tsx
  app/
    providers.tsx
    router.tsx
    RouteGuards.tsx
    SessionProvider.tsx
    sessionContext.ts
  containers/
    auth/{LoginContainer,SignupContainer,SessionNoticeContainer}.tsx
    layout/{AppLayoutContainer,AuthLayoutContainer}.tsx
    workspace/WorkspaceContainer.tsx
    status/StatusContainer.tsx
    preferences/{LanguageSelectContainer,TimeZoneSelectContainer}.tsx
  components/
    auth/{LoginForm,SignupForm,SessionNotice}.tsx
    layout/{AppLayout,AuthLayout}.tsx
    workspace/WorkspaceView.tsx
    status/StatusPage.tsx
  services/
    apiService.ts
    apiErrors.ts
    authService.ts
    authSchemas.ts
    sessionService.ts
    sessionCoordinator.ts
    sessionMetadataStore.ts
  queries/
    queryClient.ts
    queryKeys.ts
  hooks/
    useSession.ts
    useTranslatedValidation.ts
  interfaces/
    api.ts
    session.ts
    transport.ts
    generated/schema.d.ts
  constants/
    api.ts
    routes.ts
    session.ts
    preferences.ts
    validation.ts
  utils/
    formValidation.ts
  realtime/                         # only when implemented in Increment 5
  shared/
    dates/
    i18n/
    navigation/
    permissions/
    theme/
    ui/                             # universal, presentation-focused controls
```

## 4. Dependency and state rules

Normal business-data flow:

```text
Container -> Query hook -> Domain service -> API transport -> Backend
Container -> Presentation component -> UI callbacks -> Container
```

Authentication remains a deliberate exception: container -> `useSession` -> session
service -> auth service -> public HTTP transport. Do not move login/refresh results
into TanStack Query, and do not store access tokens in QueryClient, React snapshots,
browser storage, constants or URLs. The session service owns the in-memory token.

`apiService.ts` exposes public and authenticated client factories using the current
Axios behavior. Authenticated transport receives a small session transport interface;
it does not import the concrete session service. The auth service receives the public
client. This prevents a session -> auth -> authenticated transport -> session cycle.

Keep `/users/me` in the existing session-controlled path, including explicit Bearer
authorization and its current refresh/error handling. Do not force it through the
generic interceptor and introduce recursive refresh. The authenticated factory is
currently tested but has no runtime business-module caller. Preserve that fact and
document it; connect it when the first approved business service needs it. Do not
create an unused singleton merely to claim it is wired.

Construct QueryClient using a factory from `queries/queryClient.ts`; the composition
root retains the session-reset callback that cancels and clears protected cache data.
Services must not import React, providers, containers, components or QueryClient.
Query hooks call injected/configured services rather than constructing new clients
or session instances on each render.

Presentation may use translation and declarative links. Reading auth, changing global
preferences, imperative navigation and permission-based scenario decisions belong to
containers (or route guards for routing). Pass selected language/time zone and change
callbacks to shared controls. Keep document-title handling as a small UI effect.

## 5. File migration checklist

| Current location                            | Target and required action                                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/api/http.ts`, `public-http.ts`         | `services/apiService.ts`; retain two separate factories and existing behavior.                                                                                                                   |
| `src/api/errors.ts`                         | `services/apiErrors.ts`; preserve normalization and safe metadata. Shared error shape types belong in `interfaces/api.ts`; generic UI uses type-only shapes rather than runtime service imports. |
| `src/api/auth-api.ts`                       | `services/authService.ts`; retain the endpoint contract and injected public client.                                                                                                              |
| `src/api/types.ts`, `generated/schema.d.ts` | `interfaces/api.ts`, `interfaces/generated/schema.d.ts`; preserve generated content and provenance.                                                                                              |
| `src/api/query-keys.ts`                     | `queries/queryKeys.ts`; preserve user/role/scope/generation isolation.                                                                                                                           |
| QueryClient construction in `main.tsx`      | Factory in `queries/queryClient.ts`; keep instance creation and reset wiring in the composition root.                                                                                            |
| `modules/auth/session/manager.ts`           | `services/sessionService.ts`; preserve the current algorithm and class API during this pass.                                                                                                     |
| Session coordinator and metadata store      | `services/sessionCoordinator.ts`, `sessionMetadataStore.ts`; preserve storage names, schemas and transaction ordering.                                                                           |
| Shared session/transport types              | `interfaces/session.ts`, `interfaces/transport.ts`; include contracts currently declared inline when shared across layers.                                                                       |
| Session context and provider                | `app/sessionContext.ts`, `SessionProvider.tsx`; preserve bootstrap and event cleanup.                                                                                                            |
| `use-session.ts`                            | `hooks/useSession.ts`; keep snapshot subscription behavior.                                                                                                                                      |
| `modules/auth/schemas.ts`                   | `services/authSchemas.ts`; Zod is executable validation, not an interface.                                                                                                                       |
| `pages/form-validation.ts`                  | Split the existing React hook into `hooks/useTranslatedValidation.ts` and rule adapter into `utils/formValidation.ts`.                                                                           |
| Login/signup pages                          | Corresponding containers plus `components/auth/LoginForm.tsx` and `SignupForm.tsx`.                                                                                                              |
| Workspace page                              | `containers/workspace/WorkspaceContainer.tsx` plus `components/workspace/WorkspaceView.tsx`.                                                                                                     |
| App/auth layouts                            | Containers assemble routing/preferences/session data; presentation layouts accept props and children. Put `Outlet` in the container.                                                             |
| Status page                                 | `components/status/StatusPage.tsx`; display only. `containers/status/StatusContainer.tsx` supplies preferences and the home-navigation callback.                                                 |
| `shared/ui/SessionNotice.tsx`               | Auth container selects recovery action and presentation state; `components/auth/SessionNotice.tsx` renders it. No session hook in shared UI.                                                     |
| Shared language/time zone selects           | Keep controls in `shared/ui`, make value/change controlled props; preference containers own context reads and updates.                                                                           |
| `shared/ui/ApiFeedback.tsx`                 | Keep generic error rendering shared; move login-401/signup-409 interpretation to auth containers and pass an appropriate message/translation key.                                                |
| `app/navigation.ts`                         | Static route/menu definitions in `constants/routes.ts`; permission filtering in `shared/navigation`; shell container consumes the result.                                                        |
| Shared named values                         | Extract to the corresponding constants files without changing values; avoid duplicate API path prefixes or hardcoded replacement copies.                                                         |

For forms, containers own submission, pending/error state, session calls and Zod
payload parsing. Presentation owns Ant Design markup and may own `Form.useForm`,
field display validation and translated validation refresh. Pass field rules and
submit callbacks where necessary; do not import business services into the form.
Preserve prevention of duplicate submissions, password handling, translated errors
and unsuccessful-submission input values.

Retain component-local drawer/focus/password-visibility state in presentation. Move
workspace session access, capabilities, preference context and clock orchestration
to the workspace container. Do not split each visual block into its own file unless
it has an independent responsibility.

## 6. Approved implementation order

1. **Record the baseline.** Inspect current worktree changes, review instructions and
   run typecheck, lint, unit/component tests, build and API drift check. Record existing
   warnings/failures separately. Use isolated E2E fixtures; preserve unrelated edits.
2. **Move infrastructure.** Introduce the services/interfaces/queries/constants paths,
   move implementations and update imports. Preserve session behavior exactly.
   Update `scripts/api-contract.mjs` generated output path; generation/check scripts
   must still compare deterministic output against the same pinned OpenAPI snapshot.
3. **Reconnect application composition.** Move session provider/context/hook, extract
   QueryClient factory and preserve one session manager per application instance,
   StrictMode bootstrap behavior, focus/visibility handling and cache-reset wiring.
4. **Separate presentation.** Split auth forms, layouts and workspace as above. Move
   session notice and preference orchestration out of shared UI. Preserve lazy routes,
   URLs, protected redirects, accessibility, CSS classes and four-language behavior.
5. **Consolidate helpers and constants.** Move named values without changing semantics.
   Keep source of truth for storage keys, API paths and validation limits singular;
   infer API types from generated types rather than maintaining duplicate DTOs.
6. **Update consumers and remove old paths.** Update tests, codegen scripts and active
   documentation. Remove obsolete `src/api`, `src/modules` and empty directories after
   all imports move. Avoid permanent compatibility re-export files and broad barrel
   exports that hide dependencies. Update historical reports only with status notes.
7. **Verify and report.** Execute the checks below; report actual outcomes, environment
   gaps, remaining warnings and the final file map. Stop before Increment 2.

Run focused session/transport tests after infrastructure changes and form tests after
UI separation, then the full acceptance suite once the final structure is in place.
If a behavior change seems necessary, identify it separately rather than disguising
it as a file move. Substantial session redesign requires separate approval.

## 7. Security and behavior invariants

- Access token stays in per-tab service memory; refresh stays in the backend HttpOnly
  cookie. Do not expose tokens in query data, UI props, logs or persistence.
- Serialize every cookie-changing operation across tabs using the existing lock.
  Keep IndexedDB transaction completion authoritative; notification hints are not
  the source of truth. Do not rename persisted metadata keys during this refactor.
- Preserve unknown-outcome blocking and honest unconfirmed-logout recovery. Do not
  introduce automatic retries for ambiguous refresh or mutation outcomes.
- Preserve generation/epoch checks around async operations and account/role changes.
  Cancel/clear protected cache and reject stale successes and failures.
- Preserve one eligible authenticated retry on definitive 401; prevent auth endpoint
  refresh recursion. Preserve cancellation and error sanitization.
- Backend validation/authorization, DTO envelopes, refresh rotation and same-origin
  proxy behavior remain authoritative and unchanged.

## 8. Acceptance checklist

- [x] Responsibilities follow section 2; no business/session/query imports in
      presentation, and no React imports in services. Review dependencies, not just paths.
- [x] No imports reference removed paths. Inspect source, tests, scripts and active
      docs; historical reports may retain clearly identified original paths.
- [x] Generated schema content and pinned contract/provenance are unchanged except
      for the schema's filesystem destination.
- [x] `npm run api:check`, `npm run typecheck`, `npm run lint`, `npm test`,
      `npm run build`, and `npm run format:check` pass, or pre-existing issues are reported.
- [x] Existing regression coverage is preserved. Adjust imports/mocks; add or change
      behavior tests only where the separation introduces a meaningful coverage gap.
- [x] Real-backend E2E covers signup/login/reload, concurrent tabs, refresh, account
      switch, stale responses, logout/revocation uncertainty and blocked refresh recovery.
- [x] Forms preserve validation, translated messages, entered values and duplicate
      submit protection; workspace, responsive drawer, keyboard navigation, deep links,
      four locales and independent time zone selection still work.
- [x] Run existing Chromium/Firefox/WebKit journeys using the documented environment.
      If native WebKit is unavailable, use the documented Linux workflow or report the
      limitation. Current engines do not certify historical browser baselines; preserve
      all five build targets and report any unexecuted baseline checks honestly.
- [x] No dependency/lockfile/backend/API-contract changes and no newly introduced
      browser API requirements. Disposable E2E resources are cleaned up.
- [x] README and architecture plans describe the implemented structure. Mark this
      checklist completed only after implementation and evidence are available.

## 9. Approval boundary

Approval of this plan permits the structural migration, the specified UI separation,
helper/constant extraction and associated test/script/documentation updates. It does
not approve a new auth algorithm, dependency upgrades, new functionality or the next
increment. The user explicitly approved implementation on 2026-11-17.
