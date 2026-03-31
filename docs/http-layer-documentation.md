# HTTP Layer Documentation

This is the complete request lifecycle for the current project HTTP stack, including:
- where API calls start in UI/features
- which files/functions are executed
- how auth headers are injected
- how `401 -> refresh -> retry` works
- where errors are normalized
- what bypasses this flow

## 1) Active Stack (Current Runtime Wiring)

The active API provider is Nest HTTP:

- `src/lib/api/index.ts`
  - `api` points to `nestApi` from `src/lib/api/providers/http-provider.ts`

Main composition happens in:
- `src/lib/api/providers/http-provider.ts`
  - `const http = applyDefaultNestInterceptors(createNestHttpClient());`
  - services are created with this `http`:
    - `createNestAuthService(http)`
    - `createNestWorkspaceService(http)`
    - `createNestProjectService(http)`
    - `createNestProjectHistoryService(http)`

This means all calls done via `api.*` go through the interceptor-enabled HTTP client.

## 2) End-to-End Lifecycle (High-Level)

```mermaid
flowchart LR
  A[UI/Feature code] --> B[api.* in src/lib/api/index.ts]
  B --> C[nestApi in providers/http-provider.ts]
  C --> D[Nest service method]
  D --> E[intercepted http client]
  E --> F[request interceptors]
  F --> G[base http client fetch]
  G --> H{HTTP status}
  H -->|2xx| I[service normalize/unpack]
  I --> J[provider parser]
  J --> K[Result ok]
  H -->|non-2xx| L[ApiError]
  L --> M[error interceptors]
  M --> N{401 recoverable?}
  N -->|yes| O[refresh token call]
  O --> P[retry original request once]
  P --> I
  N -->|no| Q[logout fallback if auth failure]
  Q --> R[toAppError]
  R --> S[Result err]
```

## 3) Detailed Function-by-Function Call Graph

## 3.1 UI/Feature Entry Points (examples in this repo)

Common callsites:
- `src/components/Home/Header/index.tsx`
  - `api.workspaces.getUserWorkspaces()`
  - `api.workspaces.createWorkspace(...)`
- `src/components/Home/HeroSection/index.tsx`
  - `api.projects.createProjectFromPrompt(...)`
  - `api.projectHistory.getUserProjects(...)`
  - `api.projectHistory.getProjectPromptHistory(...)`
- `src/lib/auth/auth-service.ts` (wrapper)
  - `api.auth.login/signup/oauthLogin/logout/getSession/...`

## 3.2 API Facade

- `src/lib/api/index.ts`
  - exports `api` as an `ApiLayer`
  - currently bound to `nestApi`

## 3.3 Provider Boundary

- `src/lib/api/providers/http-provider.ts`
  - Receives service responses/exceptions.
  - Uses:
    - `guard(run, parse, scope)` for parsed responses
    - `attempt(run, scope)` for pass-through operations
  - Converts thrown errors to app errors:
    - `toAppError(error, { scope })`
  - Returns `Result<T, AppError>` using `ok(...)` / `err(...)`

## 3.4 Domain Services (throw-based low-level layer)

- Auth: `src/lib/api/services/nest/auth.service.ts`
- Workspaces: `src/lib/api/services/nest/workspaces.service.ts`
- Projects: `src/lib/api/services/nest/projects.service.ts`
- Project history: `src/lib/api/services/nest/project-history.service.ts`

Each service:
- calls `http.get/post/patch/delete`
- unwraps response envelopes via `unwrapData(...)` (from `services/nest/common.ts`)
- validates required input via `requireNonEmptyString(...)` where needed
- normalizes backend shape to frontend contract
- throws `ApiError` on invalid contract/input

## 3.5 Interceptor Layer

- `src/lib/api/interceptors/http-interceptors.ts`
  - `createInterceptedHttpClient(baseClient, options)`
  - `applyDefaultNestInterceptors(baseClient)`
  - default interceptors:
    - `authTokenInterceptor` (request phase)
    - `unauthorizedInterceptor` (error phase, includes refresh logic)

## 3.6 Transport Layer

- `src/lib/api/client/http-client.ts`
  - `createNestHttpClient()`
  - builds URL (`resolveBaseUrl`, `withQuery`)
  - executes `fetch`
  - parses response (`parseResponse`)
  - throws `ApiError` on non-2xx (`toApiError`)

## 4) 401 Refresh Token Lifecycle (Exact Behavior)

When a request fails with `401` from base client:

1. `unauthorizedInterceptor` runs.
2. It skips refresh if:
   - request already retried (`x-n0-auth-retried: 1`)
   - request path is auth refresh/login/logout
3. It checks refresh token existence:
   - `sessionBoundary.storage.getItem(sessionBoundary.storage.keys.refreshToken)`
4. If refresh token exists:
   - calls `POST /api/auth/refresh` (`NEST_ENDPOINTS.auth.refresh`)
   - sends body with both keys:
     - `refreshToken`
     - `refresh_token`
   - uses `credentials: "include"`
5. Parses new tokens from payload (supports variants):
   - `accessToken` / `access_token`
   - `refreshToken` / `refresh_token`
   - optional expiry fields
6. Persists tokens via `sessionBoundary.auth.login(...)`.
7. Retries original request once with:
   - new `Authorization: Bearer <newAccessToken>`
   - `x-n0-auth-retried: 1`
8. If refresh fails or retry fails:
   - `forceLogout()`:
     - `sessionBoundary.auth.logout({ emit: false })`
     - `useUserStore.getState().clearUser()`
     - `sessionBoundary.events.emitAuthChanged()`

Concurrency note:
- A module-level `refreshPromise` ensures only one refresh request is in-flight.
- Parallel `401`s await the same promise.

## 5) Response and Error Normalization Lifecycle

Success path:
1. HTTP client returns raw payload.
2. Service unwraps/normalizes payload.
3. Provider parser validates runtime shape (`parseAuthResponse`, `parseWorkspaceSummaryList`, etc.).
4. Provider returns `ok(parsedData)`.

Failure path:
1. Transport throws `ApiError`.
2. Error interceptor may recover (refresh+retry) and return recovered payload.
3. If not recovered, provider catches and maps with `toAppError`.
4. Provider returns `err(AppError)`.

## 6) Endpoint Routing Source of Truth

- `src/lib/api/endpoints/endpoints.ts`
  - holds all Nest routes:
    - `auth.*`
    - `workspaces.*`
    - `projects.*`
    - `projectHistory.*`

Notable auth routes:
- `/api/auth/login`
- `/api/auth/signup`
- `/api/auth/refresh`
- `/api/auth/me`
- `/api/users/:id` (update user)

## 7) Concrete Example Walkthroughs

## 7.1 Example A: `api.workspaces.getUserWorkspaces()`

Path:
1. Component calls `api.workspaces.getUserWorkspaces()`
2. `api` -> `nestApi.workspaces.getUserWorkspaces` (`http-provider.ts`)
3. Provider `guard(...)` calls `workspaceService.getUserWorkspaces()`
4. Service calls `http.get(NEST_ENDPOINTS.workspaces.my)`
5. Request interceptor injects access token
6. Base client fetches
7. If `401`, error interceptor runs refresh flow and retries once
8. Service normalizes list shape
9. Provider parser validates workspace list
10. Returns `Result.ok(data)` to caller

## 7.2 Example B: `auth.login(email, password)` from UI wrapper

Path:
1. UI calls `auth.login(...)` (`src/lib/auth/auth-service.ts`)
2. Wrapper calls `api.auth.login(...)` and `unwrapResult(...)`
3. Provider `guard(...)` calls Nest auth service `login(...)`
4. Service calls `http.post('/api/auth/login', { email, password })`
5. Service normalizes session and persists:
   - access/refresh tokens into `sessionBoundary`
   - user data in `useUserStore`
6. Provider parser validates auth response
7. Wrapper returns plain data (or throws mapped AppError)

## 8) What Bypasses This Lifecycle

Only calls using `api` (`src/lib/api/index.ts`) are guaranteed to traverse this full HTTP pipeline.

Direct `fetch(...)` calls elsewhere do not automatically get:
- auth token injection
- interceptor-based refresh/retry
- centralized logout fallback
- provider-level `Result<T, AppError>` normalization

## 9) File-by-File Responsibilities (Quick Index)

- `src/lib/api/index.ts`
  - exposes active provider (`nestApi`) as `api`
- `src/lib/api/providers/http-provider.ts`
  - composition + `Result` boundary + parser boundary
- `src/lib/api/client/http-client.ts`
  - low-level transport
- `src/lib/api/interceptors/http-interceptors.ts`
  - auth header injection + refresh/retry + logout fallback
- `src/lib/api/services/nest/*.service.ts`
  - endpoint calls + payload normalization for each domain
- `src/lib/api/services/nest/common.ts`
  - shared helpers (`unwrapData`, `requireNonEmptyString`)
- `src/lib/api/endpoints/endpoints.ts`
  - route constants
- `src/lib/errors/app-error.ts`
  - `ApiError` -> `AppError` normalization
- `src/lib/api/result.ts`
  - `Result<T, AppError>` helpers (`ok`, `err`, `unwrapResult`)

## 10) Troubleshooting Checklist

If refresh is not being called on `401`:

1. Confirm the failing request was initiated through `api.*`, not direct `fetch`.
2. Confirm `n0_refresh_token` exists in browser storage.
3. Confirm failing route is not one of excluded paths:
   - `/api/auth/refresh`
   - `/api/auth/login`
   - `/api/auth/logout`
4. Confirm request is not already marked retried:
   - `x-n0-auth-retried: 1`
5. Confirm backend refresh endpoint contract returns access token in supported keys.

## 11) Current Status

Implemented and active:
- transport client
- interceptor wrapper
- request auth header injection
- `401` refresh + retry-once + logout fallback
- provider-level `Result` + parser boundary
- Nest domain services (auth/workspaces/projects/project-history)

Known boundary:
- direct `fetch(...)` paths are outside this lifecycle unless migrated to `api.*`
