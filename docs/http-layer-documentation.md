# HTTP Layer Documentation

This document describes the current Nest-based HTTP integration used by the frontend.
It reflects the implementation currently wired through `src/lib/api`.

## Request Flow

1. UI or feature code calls `api.<domain>.<method>()` from `src/lib/api/index.ts`.
2. `src/lib/api/providers/http-provider.ts` routes the call to a low-level HTTP service provider.
3. The provider wraps the service call with:
   - error normalization via `toAppError(...)`
   - `Result<T, AppError>` conversion
   - runtime response validation via parsers in `src/lib/api/response-parsers.ts`
4. The low-level service calls the HTTP client.
5. The HTTP client sends the request to `NEXT_PUBLIC_API_BASE_URL + path`.
6. Interceptors inject auth and handle auth-change signaling on `401`.

## File Roles

### [src/lib/api/index.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/index.ts)

Role:
- Exposes the active API provider as `api`.
- This is the only entry point UI code should consume.

Key export:
- `api`: currently points to the Nest provider.

### [src/lib/api/client/http-client.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/client/http-client.ts)

Role:
- Minimal transport layer.
- Knows how to perform HTTP requests, but does not know any domain logic.

Key types:
- `HttpRequestConfig`: request configuration for path, method, headers, query, body, signal, credentials.
- `HttpClient`: typed client contract with `request/get/post/put/patch/delete`.

Key functions:
- `createNestHttpClient()`
  - Creates the base HTTP client.
  - Resolves `NEXT_PUBLIC_API_BASE_URL`.
  - Merges default headers.
  - Serializes query params and JSON body.
  - Parses JSON/text responses.
  - Throws `ApiError` on non-2xx responses.

Internal helpers:
- `resolveBaseUrl()`: trims trailing slash from base URL.
- `withQuery()`: appends query string to a path.
- `parseResponse()`: parses JSON when content-type is JSON, else falls back to text.
- `toApiError()`: converts failed HTTP responses into `ApiError`.

### [src/lib/api/interceptors/http-interceptors.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/interceptors/http-interceptors.ts)

Role:
- Applies request/response/error interception outside the base client.
- Keeps transport concerns separate from auth/session behavior.

Key types:
- `RequestInterceptor`
- `ResponseInterceptor`
- `ErrorInterceptor`

Key functions:
- `createInterceptedHttpClient(baseClient, options)`
  - Wraps a base client.
  - Runs request interceptors before the call.
  - Runs response interceptors after success.
  - Runs error interceptors after failure.

- `applyDefaultNestInterceptors(baseClient)`
  - Applies the default interceptor set used by the Nest provider.

Internal interceptors:
- `authTokenInterceptor`
  - Reads the access token from `sessionBoundary`.
  - Adds `Authorization: Bearer <token>` unless already present.

- `unauthorizedInterceptor`
  - Emits auth-change event on `401` responses.

### [src/lib/api/endpoints/endpoints.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/endpoints/endpoints.ts)

Role:
- Central registry of backend paths used by the Nest HTTP layer.
- Keeps route strings out of services.

Current domains:
- `auth`
- `workspaces`
- `projects`
- `projectHistory`

Notes:
- `auth` and `workspaces` are partially aligned to provided Swagger specs.
- `projects` and `projectHistory` still contain placeholder routes until their Swagger is shared.

### [src/lib/api/constants/error-constants.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/constants/error-constants.ts)

Role:
- Centralizes low-level API error codes and fallback error messages for Nest services.

Exports:
- `NEST_API_ERROR_CODES`
- `NEST_API_ERROR_MESSAGES`

Usage:
- Services use these constants instead of hardcoded error strings/codes.
- This keeps the new HTTP layer aligned with the cleanup rule that messages/codes should be centralized.

### [src/lib/api/services/nest/common.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/services/nest/common.ts)

Role:
- Shared helpers used by low-level Nest services.

Key functions:
- `unwrapData(value)`
  - Unwraps `{ data: ... }` style responses.
  - Returns raw value when response is already unwrapped.

- `requireNonEmptyString(value, message)`
  - Validates required string input.
  - Throws `ApiError(400, message)` when invalid.

### [src/lib/api/services/nest/auth.service.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/services/nest/auth.service.ts)

Role:
- Low-level auth service for Nest auth APIs.
- Preserves frontend auth/session behavior expected by current UI.

What it does:
- Calls auth endpoints.
- Normalizes multiple possible response shapes into the frontend `Session` contract.
- Syncs auth state to `sessionBoundary` and `useUserStore`.

Key functions:
- `createNestAuthService(http)`
  - Factory returning auth methods.

- `login(email, password)`
  - Calls Nest login endpoint.
  - Normalizes session response.
  - Persists session locally.

- `signup(email, password, name?)`
  - Calls Nest signup endpoint using Swagger-aligned `displayName`.
  - Normalizes session response.
  - Persists session locally.

- `oauthLogin(provider, redirectTo?)`
  - Resolves to Google or GitHub auth endpoint.
  - Returns authorization URL.

- `logout()`
  - Clears frontend session state.
  - Clears playground stores.

- `getSession()`
  - Calls `/api/auth/me`.
  - Normalizes current-user payload into frontend `Session`.

- `checkProfileGate(userId?)`
  - Uses current session/profile to decide:
    - `missing`
    - `incomplete`
    - `complete`

- `initializeUser(userId, fullName, email, platformPreferences, projectType)`
  - Uses `PATCH /api/users/:id`.
  - Returns the frontend onboarding completion shape expected by UI.

Internal helpers:
- `normalizeSession(input)`: maps backend auth payload to frontend `Session`.
- `persistSession(session, tokenType)`: syncs storage + user store + auth event.
- `clearStoredSession()`: clears storage + user store + auth event.

### [src/lib/api/services/nest/workspaces.service.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/services/nest/workspaces.service.ts)

Role:
- Low-level workspace service aligned to the workspace Swagger on port `3004`.

What it does:
- Reads current user identity from store/session token.
- Calls workspace endpoints.
- Normalizes varied workspace response shapes into frontend workspace contract.

Key functions:
- `createNestWorkspaceService(http)`
  - Factory returning workspace methods.

- `getUserWorkspaces()`
  - Calls `/api/workspaces/my`.
  - Normalizes list payloads from possible envelopes.
  - Sorts by `created_at`.

- `deleteWorkspace(workspaceId)`
  - Calls `/api/workspaces/:id`.

- `createWorkspace(input)`
  - Calls `/api/workspaces`.
  - Sends Swagger-required payload:
    - `ownerUserId`
    - `slug`
    - `name`

Internal helpers:
- `toSlug(name)`: generates slug from workspace name.
- `resolveCurrentUserId()`: resolves current user from store or JWT.
- `normalizeWorkspace(value)`: maps backend row to frontend `WorkspaceRow`.
- `normalizeWorkspaceListPayload(value)`: unwraps list envelopes.

### [src/lib/api/services/nest/projects.service.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/services/nest/projects.service.ts)

Role:
- Low-level project service.
- Currently preserves frontend contract shape, but endpoint mapping is still provisional.

What it does:
- Validates input.
- Calls project endpoints.
- Normalizes project and project-version responses into frontend contract.

Key functions:
- `createNestProjectService(http)`
  - Factory returning project methods.

- `getProjectChatId(projectId)`
  - Loads chat id for a project.

- `createProjectFromPrompt(prompt)`
  - Uses current workspace id from store if available.

- `createProject(input)`
  - Creates a project using current contract shape.

- `createProjectVersion(input)`
  - Creates a new project version.

Internal helpers:
- `normalizeCreateProjectResult(value, fallbackPrompt)`
- `normalizeCreateProjectVersionResult(value)`

Note:
- This file should be revisited once project-generation Swagger is available.

### [src/lib/api/services/nest/project-history.service.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/services/nest/project-history.service.ts)

Role:
- Low-level project history service.
- Keeps frontend prompt-history/project-list shapes stable.

Key functions:
- `createNestProjectHistoryService(http)`
  - Factory returning history methods.

- `getUserProjects(workspaceId?)`
  - Returns normalized project summaries.

- `getProjectPromptHistory(projectId)`
  - Returns normalized prompt history entries.

Internal helpers:
- `normalizeProjectSummary(value)`
- `normalizePromptHistoryEntry(value)`

Note:
- Endpoint mapping is still provisional until project/history Swagger is shared.

### [src/lib/api/providers/http-provider.ts](c:/Users/medha/Downloads/projects/n0/N0-frontend/src/lib/api/providers/http-provider.ts)

Role:
- Provider boundary between low-level throw-based services and UI-facing `ApiLayer`.
- This is the main composition file of the new HTTP architecture.

What it does:
- Creates the base HTTP client.
- Applies default interceptors.
- Instantiates all low-level Nest services.
- Wraps service calls into `Result<T, AppError>`.
- Validates server responses through runtime parsers.

Key functions:
- `guard(run, parse, scope)`
  - Use when the service returns data that must be parsed/validated.
  - Converts thrown errors into `AppError`.

- `attempt(run, scope)`
  - Use when no response parser is needed.
  - Converts thrown errors into `AppError`.

Key export:
- `nestApi`
  - `ApiLayer` implementation used by `src/lib/api/index.ts`.

## Supporting Existing Architecture

The Nest HTTP layer is intentionally aligned with the cleanup architecture already present in the repo:

- `Result<T, AppError>` boundary:
  - Implemented in provider layer.

- Runtime response validation:
  - Done with existing parsers in `src/lib/api/response-parsers.ts`.

- Error normalization:
  - Done via `toAppError(...)` in `src/lib/errors/app-error.ts`.

- Session/auth boundary:
  - Uses `src/lib/auth/session-boundary.ts`.

- Constantized service error messages:
  - Uses `src/lib/api/constants/error-constants.ts`.

## Current Status

Implemented and wired:
- base HTTP client
- interceptor wrapper
- Nest provider
- auth service
- workspace service
- provisional project service
- provisional project history service

Swagger-aligned:
- auth service
- workspace service

Still pending exact backend alignment:
- project creation endpoints
- project history endpoints
