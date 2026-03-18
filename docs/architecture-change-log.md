# Architecture Change Log

## 2026-03-13 - Message Catalog (Phase 1)

### Goal
- Start migration to a typed message catalog so user-facing copy is referenced by keys, not inline literals.

### Changes Made
- Added [src/lib/constants/messages.ts](src/lib/constants/messages.ts)
  - Created `MESSAGE_CATALOG` with dot-notation keys (for example `auth.logout.success`).
  - Added typed helper `msg(key, params?)` with compile-time key safety and typed interpolation params.
  - Added interpolation support for dynamic messages (for example invite/suggestion/multiselect counts/errors).

- Updated [src/components/Playground/DesktopPlaygroundHeader.tsx](src/components/Playground/DesktopPlaygroundHeader.tsx)
  - Replaced toast literals with message keys:
    - `playground.history.restore.success`
    - `playground.history.snapshot.load.failed`
    - `playground.history.restore.failed`
  - Replaced history dropdown labels with message keys:
    - `playground.history.loading`
    - `playground.history.empty`
  - Replaced system action labels/aria/title strings with message keys:
    - `playground.sidebar.open`
    - `playground.sidebar.close`
    - `playground.view.restricted.noCode`
    - `playground.view.code`
    - `playground.preview.noFilesystem`
    - `playground.preview.rebuilding.title`
    - `playground.preview.rebuild.title`
    - `playground.publish.action`

- Updated [src/app/(authorised)/project/[projectId]/page.tsx](src/app/(authorised)/project/[projectId]/page.tsx)
  - Replaced toast literals with message keys:
    - `project.build.start.failed`
    - `auth.logout.success`

- Updated [src/components/Auth/AuthForm.tsx](src/components/Auth/AuthForm.tsx)
  - Replaced toast literals with message keys:
    - `auth.login.success`
    - `auth.signup.success.completeProfile`
    - `auth.signup.accountExists.completeProfile`

- Updated [src/components/Home/Header/index.tsx](src/components/Home/Header/index.tsx)
  - Replaced toast literals with message keys:
    - `auth.profile.complete.warning`
    - `auth.logout.success`
    - `workspace.create.success`
    - `workspace.create.failed` (fallback)

- Updated [src/components/Home/HeroSection/index.tsx](src/components/Home/HeroSection/index.tsx)
  - Replaced toast literals with message keys:
    - `generic.retry.error`
    - `project.create.success`

- Updated [src/components/People/PeopleDetail.tsx](src/components/People/PeopleDetail.tsx)
  - Replaced toast literals with message keys:
    - `people.role.update.success`
    - `people.invite.success` (interpolated `count`)

- Updated [src/components/People/RemoveMemberDialog.tsx](src/components/People/RemoveMemberDialog.tsx)
  - Replaced toast literal with message key:
    - `people.remove.one.success`

- Updated [src/components/Share/ShareProjectPanel.tsx](src/components/Share/ShareProjectPanel.tsx)
  - Replaced toast literals with message keys:
    - `share.invite.success` (interpolated `count`)
    - `share.copyLink.failed`

- Updated [src/components/Share/PeopleWithAccessPanel.tsx](src/components/Share/PeopleWithAccessPanel.tsx)
  - Replaced toast literal with message key:
    - `share.remove.one.success`

- Updated [src/components/Account/AccountDetails.tsx](src/components/Account/AccountDetails.tsx)
  - Replaced toast literals with message keys:
    - `account.profile.copyUrl.failed`
    - `account.authenticator.enabled`
    - `account.phone.enabled`
    - `account.deleted.success`

- Updated [src/components/Account/UpdatePasswordDialog.tsx](src/components/Account/UpdatePasswordDialog.tsx)
  - Replaced toast literal with message key:
    - `auth.password.update.success`

- Updated [src/components/Playground/GitIntegrationUI.tsx](src/components/Playground/GitIntegrationUI.tsx)
  - Replaced toast literals with message keys:
    - `integration.open.configure.success`
    - `integration.authorization.success`

- Updated [src/components/Playground/MultiselectModal.tsx](src/components/Playground/MultiselectModal.tsx)
  - Replaced toast literals with message keys:
    - `playground.multiselect.disabled`
    - `playground.multiselect.submit.failed` (interpolated `error`)

- Updated [src/components/Playground/SuggestionChips.tsx](src/components/Playground/SuggestionChips.tsx)
  - Replaced toast literals with message keys:
    - `playground.suggestion.projectId.missing`
    - `playground.suggestion.disabled`
    - `playground.suggestion.submit.failed` (interpolated `error`)

- Updated [src/components/Settings/SettingsContent.tsx](src/components/Settings/SettingsContent.tsx)
  - Replaced toast literals with message keys:
    - `workspace.delete.success`
    - `workspace.delete.failed` (fallback)

- Updated [src/components/Settings/SettingsDrawer.tsx](src/components/Settings/SettingsDrawer.tsx)
  - Replaced toast literals with message keys:
    - `workspace.delete.success`
    - `workspace.delete.failed` (fallback)

### Notes
- Dynamic server/API error messages are still passed through directly in places where message text originates from backend payloads. These will be normalized in the planned error-mapping layer.

## 2026-03-13 - Notification Gateway (Phase 2)

### Goal
- Introduce a single notification gateway so call sites use keys (`notifyKey(...)`) and toast behavior is controlled from one place.

### Changes Made
- Updated [src/lib/notify.tsx](src/lib/notify.tsx)
  - Added centralized `NOTIFICATION_BEHAVIOR` map that defines `type`, `variant`, and `duration` per message key.
  - Added typed `NotificationKey` from `NOTIFICATION_BEHAVIOR`.
  - Added `notifyKey(key, options?)` API:
    - Resolves copy via `msg(key, params?)`
    - Applies behavior via centralized mapping
    - Allows optional override (`variant`, `duration`, `description`)
  - Refactored existing toast rendering into shared `showToast(...)` helper.
  - Kept `notify.success/warning/error` for backward compatibility.

- Migrated key-based toast calls to `notifyKey(...)`:
  - [src/app/(authorised)/project/[projectId]/page.tsx](src/app/(authorised)/project/[projectId]/page.tsx)
  - [src/components/Auth/AuthForm.tsx](src/components/Auth/AuthForm.tsx)
  - [src/components/Home/Header/index.tsx](src/components/Home/Header/index.tsx)
  - [src/components/Home/HeroSection/index.tsx](src/components/Home/HeroSection/index.tsx)
  - [src/components/People/PeopleDetail.tsx](src/components/People/PeopleDetail.tsx)
  - [src/components/People/RemoveMemberDialog.tsx](src/components/People/RemoveMemberDialog.tsx)
  - [src/components/Share/ShareProjectPanel.tsx](src/components/Share/ShareProjectPanel.tsx)
  - [src/components/Share/PeopleWithAccessPanel.tsx](src/components/Share/PeopleWithAccessPanel.tsx)
  - [src/components/Account/AccountDetails.tsx](src/components/Account/AccountDetails.tsx)
  - [src/components/Account/UpdatePasswordDialog.tsx](src/components/Account/UpdatePasswordDialog.tsx)
  - [src/components/Playground/DesktopPlaygroundHeader.tsx](src/components/Playground/DesktopPlaygroundHeader.tsx)
  - [src/components/Playground/GitIntegrationUI.tsx](src/components/Playground/GitIntegrationUI.tsx)
  - [src/components/Playground/MultiselectModal.tsx](src/components/Playground/MultiselectModal.tsx)
  - [src/components/Playground/SuggestionChips.tsx](src/components/Playground/SuggestionChips.tsx)
  - [src/components/Settings/SettingsContent.tsx](src/components/Settings/SettingsContent.tsx)
  - [src/components/Settings/SettingsDrawer.tsx](src/components/Settings/SettingsDrawer.tsx)

### Notes
- Dynamic/raw error notifications (for example backend-generated messages) still use `notify.error(message)` where message text is not catalog-keyed yet.

## 2026-03-13 - Error Normalization Layer (Phase 3)

### Goal
- Introduce a stable application-level error model so UI code never parses raw backend error payload shapes.
- Normalize API/Supabase/raw JS errors into consistent `AppError` codes and user-safe messages.

### Changes Made
- Added [src/lib/errors/app-error.ts](src/lib/errors/app-error.ts)
  - Introduced `AppError` contract:
    - `code`
    - `scope`
    - `retryable`
    - `message`
    - `details`
    - `status`
    - `cause`
  - Added `toAppError(error, options?)`:
    - Handles `ApiError` normalization
    - Handles network errors and abort errors
    - Handles unknown/runtime errors
  - Added stable code mapping sources:
    - API payload code -> app code (`API_CODE_TO_APP_CODE`)
    - HTTP status -> app code (`mapStatusToCode`)
  - Added `appErrorMessageKey(...)` and `appErrorMessage(...)`:
    - Converts normalized app codes into message catalog keys
    - Ensures UI gets controlled, user-safe message strings

- Updated [src/lib/constants/messages.ts](src/lib/constants/messages.ts)
  - Added dedicated error message keys:
    - `error.auth.emailNotConfirmed`
    - `error.auth.userExists`
    - `error.auth.sessionExpired`
    - `error.auth.unauthorized`
    - `error.auth.forbidden`
    - `error.request.invalid`
    - `error.resource.notFound`
    - `error.storage.conflict`
    - `error.network.unavailable`
    - `error.server.unexpected`

- Migrated components from raw-shape parsing to normalized errors:
  - [src/components/Auth/AuthForm.tsx](src/components/Auth/AuthForm.tsx)
    - Removed direct `ApiError` payload parsing in `getReadableError`.
    - Uses `toAppError(...)` for code-driven flow (`auth_profile_incomplete`).
    - Uses `appErrorMessage(...)` for submit errors.
  - [src/components/Auth/AuthModal.tsx](src/components/Auth/AuthModal.tsx)
    - Replaced custom readable-error parser with `appErrorMessage(...)`.
  - [src/components/OnBoarding/OnBoarding.tsx](src/components/OnBoarding/OnBoarding.tsx)
    - Replaced custom readable-error parser with `appErrorMessage(...)`.
  - [src/components/Home/HeroSection/index.tsx](src/components/Home/HeroSection/index.tsx)
    - Replaced raw error parsing with `appErrorMessage(...)` in project fetch/create failure paths.
  - [src/components/Settings/SettingsContent.tsx](src/components/Settings/SettingsContent.tsx)
    - Removed `instanceof Error ? error.message : ...` branching in delete failure path.
  - [src/components/Settings/SettingsDrawer.tsx](src/components/Settings/SettingsDrawer.tsx)
    - Removed `instanceof Error ? error.message : ...` branching in workspace delete flows.
  - [src/components/Home/Header/index.tsx](src/components/Home/Header/index.tsx)
    - Removed raw message extraction in workspace-create failure path.

### Notes
- Payload parsing still exists where it is not error handling (for example JWT decode/session profile extraction).
- UI error handling now consumes normalized app codes/messages instead of backend payload structure.

## 2026-03-13 - Auth/Session Boundary (Phase 4)

### Goal
- Centralize auth storage keys and auth custom events in one boundary module.
- Provide shared `login/logout/sync` session methods.
- Remove direct `localStorage.*` and raw `n0-auth-*` event strings from components.

### Changes Made
- Added [src/lib/auth/session-boundary.ts](src/lib/auth/session-boundary.ts)
  - Centralized storage keys:
    - `n0_access_token`
    - `n0_refresh_token`
    - `n0_token_type`
    - `n0_token_expiry`
    - `n0_prompt_draft`
    - `n0_onboarding_draft`
    - `n0_onboarding_completed`
  - Centralized auth events:
    - `n0-auth-changed`
    - `n0-auth-open`
  - Added boundary methods:
    - `sessionBoundary.auth.login(...)`
    - `sessionBoundary.auth.logout(...)`
    - `sessionBoundary.auth.syncFromOAuthHash()`
    - `sessionBoundary.auth.getAccessToken()`
    - `sessionBoundary.auth.getTokenType()`
    - `sessionBoundary.auth.isAuthenticated()`
    - `sessionBoundary.events.emitAuthChanged()`
    - `sessionBoundary.events.emitAuthOpen(mode)`
    - `sessionBoundary.events.addAuthChangedListener(listener)`
    - `sessionBoundary.events.addAuthOpenListener(listener)`
    - Prompt/onboarding draft helpers

- Migrated components to boundary methods (removed direct auth localStorage/event usage):
  - [src/components/Auth/AuthForm.tsx](src/components/Auth/AuthForm.tsx)
    - Replaced token writes + dispatch with `sessionBoundary.auth.login(...)`.
  - [src/components/Home/Header/index.tsx](src/components/Home/Header/index.tsx)
    - Replaced auth-open/auth-changed event wiring with boundary listener helpers.
    - Replaced OAuth hash token persistence with `syncFromOAuthHash()`.
    - Replaced logout token cleanup/dispatch with `sessionBoundary.auth.logout()`.
  - [src/components/Home/HeroSection/index.tsx](src/components/Home/HeroSection/index.tsx)
    - Replaced prompt draft storage reads/writes with boundary helpers.
    - Replaced auth token reads with `getAccessToken()`.
    - Replaced auth-open dispatch with `emitAuthOpen("signup")`.
    - Replaced auth change listeners with boundary listener helper.
  - [src/components/OnBoarding/OnBoarding.tsx](src/components/OnBoarding/OnBoarding.tsx)
    - Replaced onboarding draft storage with boundary helpers.
    - Replaced OAuth hash token persistence with `syncFromOAuthHash()`.
    - Replaced auth token reads and auth-changed wiring with boundary helpers.
    - Replaced onboarding completion storage and auth dispatch with boundary methods.
  - [src/app/(authorised)/project/[projectId]/page.tsx](src/app/(authorised)/project/[projectId]/page.tsx)
    - Replaced logout token cleanup/dispatch with `sessionBoundary.auth.logout()`.

- Updated shared auth/api internals to consume centralized keys/events:
  - [src/lib/api/auth.ts](src/lib/api/auth.ts)
    - Replaced direct token-type writes/removals and auth event dispatch with boundary helpers.
  - [src/lib/api/supabase-session.ts](src/lib/api/supabase-session.ts)
    - Reused centralized storage key constants from session boundary.
  - [src/lib/api/client.ts](src/lib/api/client.ts)
    - Replaced direct access-token read with boundary access-token helper.

### Notes
- Session boundary now acts as the single source of truth for auth storage keys and auth UI events.
- Component-level auth storage/event duplication has been removed in migrated flows.

## 2026-03-13 - Store Modularization (Phase 5)

### Goal
- Split the large playground Zustand store into clearer domains (`ui`, `stream`, `history`, `errors`), remove legacy compatibility fields, and add selector patterns to reduce re-renders/coupling.

### Changes Made
- Updated [src/stores/playground-store.ts](src/stores/playground-store.ts)
  - Added modular slice creators:
    - `createUiSlice`
    - `createStreamSlice`
    - `createHistorySlice`
    - `createErrorsSlice`
  - Composed slices in the store initializer to keep related state/actions grouped.
  - Removed legacy progress/edit-timeline compatibility fields from store state shape:
    - `progressMode`
    - `progressSteps`
    - `currentStepId`
    - `progressInitTimestamp`
    - `editTimeline`
    - `editTimelineInitTimestamp`
  - Kept progress and edit timeline fully instance-based (`progressInstances`, `editTimelineInstances`) with baseline-aware update methods.
  - Added and exported focused selectors:
    - `selectCurrentProgressInstance`
    - `selectCurrentModalProgressInstance`
    - `selectInlineProgressInstances`
    - `selectCurrentEditTimelineInstance`

- Added [src/stores/playground-selectors.ts](src/stores/playground-selectors.ts)
  - Introduced grouped selector hooks using shallow selection:
    - `usePlaygroundUiSlice()`
    - `usePlaygroundStreamSlice()`
    - `usePlaygroundHistorySlice()`
    - `usePlaygroundErrorsSlice()`
  - Goal is to encourage selective subscriptions rather than broad store reads.

- Updated consumers to use instance/selectors instead of legacy fields:
  - [src/components/Playground/ChatInput.tsx](src/components/Playground/ChatInput.tsx)
  - [src/components/Playground/ChatPanel.tsx](src/components/Playground/ChatPanel.tsx)
  - [src/components/Playground/ProgressPanel.tsx](src/components/Playground/ProgressPanel.tsx)
  - [src/components/Playground/EditTimeline.tsx](src/components/Playground/EditTimeline.tsx)
  - [src/hooks/useSSE.ts](src/hooks/useSSE.ts)
  - [src/lib/snapshot-builder.ts](src/lib/snapshot-builder.ts)

### Validation
- `npm run build` passes after the modularization changes.

### Notes
- Replay/API logic may still use local intermediate variables named like legacy concepts, but store persistence and UI consumption are now instance-first.

## 2026-03-17 - API Contract Hardening (Phase 6)

### Goal
- Validate server responses at API boundary before data enters UI.
- Standardize API-layer return shape to `Result<T, AppError>` for predictable error handling.

### Changes Made
- Added [src/lib/api/result.ts](src/lib/api/result.ts)
  - Introduced `Result<T, AppError>` discriminated union:
    - `{ ok: true; data }`
    - `{ ok: false; error }`
  - Added helpers:
    - `ok(...)`
    - `err(...)`
    - `toResult(...)`
    - `unwrapResult(...)`

- Added [src/lib/api/response-parsers.ts](src/lib/api/response-parsers.ts)
  - Added typed runtime parsers for boundary validation (manual typed parser approach):
    - `parseAuthResponse`
    - `parseOAuthResponse`
    - `parseWorkspaceSummaryList`
    - `parseWorkspaceRow`
    - `parseProjectSummaryList`
    - `parsePromptHistoryList`
    - `parseCreateProjectResult`
    - `parseCreateProjectVersionResult`
    - `parseNullableString`
  - Invalid response shapes now fail fast with stable `ApiError` (`invalid_contract`) before reaching UI state.

- Updated [src/lib/api/contracts.ts](src/lib/api/contracts.ts)
  - Migrated `AuthApi`, `ProjectApi`, `ProjectHistoryApi`, and `WorkspaceApi` contracts to return `Promise<Result<...>>`.

- Replaced provider implementation with boundary-safe wrapper in [src/lib/api/providers/supabase.ts](src/lib/api/providers/supabase.ts)
  - Wrapped existing Supabase API modules in `guard(...)`/`attempt(...)`.
  - Normalized thrown errors to `AppError` via `toAppError(...)`.
  - Applied response parsers per endpoint to enforce runtime contract checks.

- Kept auth consumer ergonomics by unwrapping in [src/lib/auth/auth-service.ts](src/lib/auth/auth-service.ts)
  - `auth-service` now consumes `api.auth.*` results and uses `unwrapResult(...)` to preserve existing call patterns in auth components.

- Migrated direct UI API consumers to explicit `Result` handling:
  - [src/components/Home/Header/index.tsx](src/components/Home/Header/index.tsx)
    - Workspace load/create now checks `result.ok` and handles `result.error`.
  - [src/components/Home/HeroSection/index.tsx](src/components/Home/HeroSection/index.tsx)
    - Project history load, projects list load, and create-project flow now use `Result` checks.
  - [src/components/Settings/SettingsContent.tsx](src/components/Settings/SettingsContent.tsx)
    - Workspace delete/get list now checks `result.ok`.
  - [src/components/Settings/SettingsDrawer.tsx](src/components/Settings/SettingsDrawer.tsx)
    - Workspace delete/get list now checks `result.ok`.

### Validation
- `npm run build` passes after API contract hardening changes.

### Notes
- Existing low-level API modules (`authApi`, `projectApi`, `workspaceApi`, etc.) still throw internally; boundary hardening is enforced at provider level where the UI consumes API contracts.
- This keeps migration risk low while providing immediate contract validation and predictable `Result`-based behavior at the application boundary.

### Follow-up (2026-03-18)
- Finalized direct UI migrations that still depended on throw-based flows by enforcing `result.ok` checks in workspace/project entry points.
- Added prompt-history normalization at the UI boundary (`null` -> empty string for `project_chat_id`/`prompt_id`) to match existing store expectations.
