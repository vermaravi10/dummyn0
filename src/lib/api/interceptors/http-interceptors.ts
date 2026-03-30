import { ApiError } from "@/lib/api/client";
import type { HttpClient, HttpRequestConfig } from "@/lib/api/client/http-client";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { useUserStore } from "@/stores/user.store";

type RequestInterceptor = (
  config: HttpRequestConfig
) => HttpRequestConfig | Promise<HttpRequestConfig>;

type ResponseInterceptor = <T>(
  payload: T,
  request: HttpRequestConfig
) => T | Promise<T>;

type ErrorInterceptor = (
  error: unknown,
  request: HttpRequestConfig
) => unknown | Promise<unknown>;

export const createInterceptedHttpClient = (
  baseClient: HttpClient,
  options: {
    requestInterceptors?: RequestInterceptor[];
    responseInterceptors?: ResponseInterceptor[];
    errorInterceptors?: ErrorInterceptor[];
  } = {}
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
        resolvedError = await interceptor(resolvedError, resolvedConfig);
      }
      throw resolvedError;
    }
  };

  return {
    request,
    get: <T>(path: string, options?: Omit<HttpRequestConfig, "path" | "method">) =>
      request<T>({ ...(options ?? {}), path, method: "GET" }),
    post: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">
    ) => request<T>({ ...(options ?? {}), path, body, method: "POST" }),
    put: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">
    ) => request<T>({ ...(options ?? {}), path, body, method: "PUT" }),
    patch: <T>(
      path: string,
      body?: unknown,
      options?: Omit<HttpRequestConfig, "path" | "method" | "body">
    ) => request<T>({ ...(options ?? {}), path, body, method: "PATCH" }),
    delete: <T>(path: string, options?: Omit<HttpRequestConfig, "path" | "method">) =>
      request<T>({ ...(options ?? {}), path, method: "DELETE" }),
  };
};

const authTokenInterceptor: RequestInterceptor = async (config) => {
  const token = sessionBoundary.auth.getAccessToken();
  if (!token) return config;
  const hasAuth =
    Boolean(config.headers?.Authorization) || Boolean(config.headers?.authorization);
  if (hasAuth) return config;
  return {
    ...config,
    headers: {
      ...(config.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  };
};

const unauthorizedInterceptor: ErrorInterceptor = async (error) => {
  if (
    error instanceof ApiError &&
    error.status === 401 &&
    sessionBoundary.auth.isAuthenticated()
  ) {
    sessionBoundary.auth.logout({ emit: false });
    useUserStore.getState().clearUser();
    sessionBoundary.events.emitAuthChanged();
  }
  return error;
};

export const applyDefaultNestInterceptors = (baseClient: HttpClient): HttpClient =>
  createInterceptedHttpClient(baseClient, {
    requestInterceptors: [authTokenInterceptor],
    errorInterceptors: [unauthorizedInterceptor],
  });

