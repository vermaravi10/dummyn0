import { ApiError } from "@/lib/api/client";
import type {
  HttpClient,
  HttpRequestConfig,
} from "@/lib/api/client/http-client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import { resolveAuthApiBaseUrl } from "@/lib/api/base-url";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { useUserStore } from "@/stores/user.store";

type RequestInterceptor = (
  config: HttpRequestConfig,
) => HttpRequestConfig | Promise<HttpRequestConfig>;

type ResponseInterceptor = <T>(
  payload: T,
  request: HttpRequestConfig,
) => T | Promise<T>;

type ErrorInterceptorContext<T> = {
  retryRequest: (nextConfig?: HttpRequestConfig) => Promise<T>;
};

type InterceptorRecovery<T> = {
  recovered: true;
  payload: T;
};

type ErrorInterceptor = <T>(
  error: unknown,
  request: HttpRequestConfig,
  context: ErrorInterceptorContext<T>,
) =>
  | unknown
  | InterceptorRecovery<T>
  | Promise<unknown | InterceptorRecovery<T>>;

const isInterceptorRecovery = <T>(
  value: unknown,
): value is InterceptorRecovery<T> =>
  typeof value === "object" &&
  value !== null &&
  "recovered" in value &&
  (value as InterceptorRecovery<T>).recovered === true &&
  "payload" in value;

const forceLogout = () => {
  sessionBoundary.auth.logout({ emit: false });
  useUserStore.getState().clearUser();
  sessionBoundary.events.emitAuthChanged();
  if (typeof window !== "undefined") {
    const { pathname } = window.location;
    if (pathname.startsWith("/project")) {
      window.location.replace("/");
    }
  }
};

const unwrapPayload = (payload: unknown): Record<string, unknown> => {
  if (!payload || typeof payload !== "object") return {};
  const direct = payload as Record<string, unknown>;
  const data = direct.data;
  if (data && typeof data === "object") {
    return data as Record<string, unknown>;
  }
  return direct;
};

const asStringOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.trim().length > 0 ? value : null;

const extractRefreshedTokens = (
  rawPayload: unknown,
): {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number | null;
  expiresAt?: number | null;
} | null => {
  const payload = unwrapPayload(rawPayload);
  const tokenBucket =
    (payload.tokens as Record<string, unknown> | undefined) ?? payload;

  const accessToken =
    asStringOrNull(tokenBucket.accessToken) ??
    asStringOrNull(tokenBucket.access_token);
  if (!accessToken) return null;

  const refreshToken =
    asStringOrNull(tokenBucket.refreshToken) ??
    asStringOrNull(tokenBucket.refresh_token);

  const expiresInRaw = tokenBucket.expiresIn ?? tokenBucket.expires_in;
  const expiresAtRaw = tokenBucket.expiresAt ?? tokenBucket.expires_at;

  return {
    accessToken,
    refreshToken,
    expiresIn: typeof expiresInRaw === "number" ? expiresInRaw : null,
    expiresAt: typeof expiresAtRaw === "number" ? expiresAtRaw : null,
  };
};

let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = sessionBoundary.storage.getItem(
    sessionBoundary.storage.keys.refreshToken,
  );
  if (!refreshToken) return null;
  const accessToken = sessionBoundary.auth.getAccessToken();

  const res = await fetch(
    `${resolveAuthApiBaseUrl()}${NEST_ENDPOINTS.auth.refresh}`,
    {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({
        refreshToken,
      }),
    },
  );

  const payload = await res.json().catch(() => null);
  if (!res.ok) return null;

  const nextTokens = extractRefreshedTokens(payload);
  if (!nextTokens) return null;

  sessionBoundary.auth.login({
    accessToken: nextTokens.accessToken,
    refreshToken: nextTokens.refreshToken ?? refreshToken,
    tokenType:
      sessionBoundary.auth.getTokenType()?.toLowerCase() === "oauth"
        ? "oauth"
        : "email",
    expiresIn: nextTokens.expiresIn ?? undefined,
    expiresAt: nextTokens.expiresAt ?? undefined,
  });

  return nextTokens.accessToken;
};

export const createInterceptedHttpClient = (
  baseClient: HttpClient,
  options: {
    requestInterceptors?: RequestInterceptor[];
    responseInterceptors?: ResponseInterceptor[];
    errorInterceptors?: ErrorInterceptor[];
  } = {},
): HttpClient => {
  const requestInterceptors = options.requestInterceptors ?? [];
  const responseInterceptors = options.responseInterceptors ?? [];
  const errorInterceptors = options.errorInterceptors ?? [];

  const request = async <T>(config: HttpRequestConfig): Promise<T> => {
    let resolvedConfig = config;
    for (const interceptor of requestInterceptors) {
      resolvedConfig = await interceptor(resolvedConfig);
    }

    try {
      let payload = await baseClient.request<T>(resolvedConfig);
      for (const interceptor of responseInterceptors) {
        payload = await interceptor(payload, resolvedConfig);
      }
      return payload;
    } catch (error) {
      let resolvedError: unknown = error;
      for (const interceptor of errorInterceptors) {
        const output = await interceptor<T>(resolvedError, resolvedConfig, {
          retryRequest: (nextConfig?: HttpRequestConfig) =>
            baseClient.request<T>(nextConfig ?? resolvedConfig),
        });
        if (isInterceptorRecovery<T>(output)) {
          return output.payload;
        }
        resolvedError = output;
      }
      throw resolvedError;
    }
  };

  const requestRaw = async (config: HttpRequestConfig): Promise<Response> => {
    let resolvedConfig = config;
    for (const interceptor of requestInterceptors) {
      resolvedConfig = await interceptor(resolvedConfig);
    }

    try {
      return await baseClient.requestRaw(resolvedConfig);
    } catch (error) {
      let resolvedError: unknown = error;
      for (const interceptor of errorInterceptors) {
        const output = await interceptor<Response>(resolvedError, resolvedConfig, {
          retryRequest: (nextConfig?: HttpRequestConfig) =>
            baseClient.requestRaw(nextConfig ?? resolvedConfig),
        });
        if (isInterceptorRecovery<Response>(output)) {
          return output.payload;
        }
        resolvedError = output;
      }
      throw resolvedError;
    }
  };

  return {
    requestRaw,
    request,
    get: <T>(
      path: string,
      options?: Omit<HttpRequestConfig, "path" | "method">,
    ) => request<T>({ ...(options ?? {}), path, method: "GET" }),
    post: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">,
    ) => request<T>({ ...(options ?? {}), path, body, method: "POST" }),
    put: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">,
    ) => request<T>({ ...(options ?? {}), path, body, method: "PUT" }),
    patch: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">,
    ) => request<T>({ ...(options ?? {}), path, body, method: "PATCH" }),
    delete: <T>(
      path: string,
      options?: Omit<HttpRequestConfig, "path" | "method">,
    ) => request<T>({ ...(options ?? {}), path, method: "DELETE" }),
  };
};

const authTokenInterceptor: RequestInterceptor = async (config) => {
  const token = sessionBoundary.auth.getAccessToken();
  if (!token) return config;
  const hasAuth =
    Boolean(config.headers?.Authorization) ||
    Boolean(config.headers?.authorization);
  if (hasAuth) return config;
  return {
    ...config,
    headers: {
      ...(config.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  };
};

const unauthorizedInterceptor: ErrorInterceptor = async (
  error: any,
  request,
  context,
) => {
  const isAuthError =
    error.status === 401 ||
    (error.status === 400 &&
      error.message === "Invalid or expired access token");
  if (!(error instanceof ApiError) || !isAuthError) {
    return error;
  }

  const retried =
    request.headers?.["x-n0-auth-retried"] === "1" ||
    request.headers?.["X-N0-Auth-Retried"] === "1";
  const isRefreshPath = request.path.includes(NEST_ENDPOINTS.auth.refresh);
  const isAuthLogoutPath = request.path.includes(NEST_ENDPOINTS.auth.logout);
  const isAuthLoginPath = request.path.includes(NEST_ENDPOINTS.auth.login);
  const hasRefreshToken = Boolean(
    sessionBoundary.storage.getItem(sessionBoundary.storage.keys.refreshToken),
  );

  if (retried) {
    if (sessionBoundary.auth.isAuthenticated()) {
      forceLogout();
    }
    return error;
  }

  if (isRefreshPath || isAuthLogoutPath || isAuthLoginPath) {
    return error;
  }

  if (!hasRefreshToken) {
    return error;
  }

  try {
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
    }

    const nextAccessToken = await refreshPromise;
    if (!nextAccessToken) {
      forceLogout();
      return error;
    }

    const retryHeaders = { ...(request.headers ?? {}) };
    delete retryHeaders.Authorization;
    delete retryHeaders.authorization;

    const retryPayload = await context.retryRequest({
      ...request,
      headers: {
        ...retryHeaders,
        Authorization: `Bearer ${nextAccessToken}`,
        "x-n0-auth-retried": "1",
      },
    });
    return { recovered: true, payload: retryPayload };
  } catch (retryError) {
    if (retryError instanceof ApiError && retryError.status !== 401) {
      return retryError;
    }
    forceLogout();
    return retryError;
  }
};

export const applyDefaultNestInterceptors = (
  baseClient: HttpClient,
): HttpClient =>
  createInterceptedHttpClient(baseClient, {
    requestInterceptors: [authTokenInterceptor],
    errorInterceptors: [unauthorizedInterceptor],
  });
