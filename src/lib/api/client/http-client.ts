import { ApiError } from "@/lib/api/client";
import { buildApiUrl } from "@/lib/api/base-url";

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

type QueryValue = string | number | boolean | null | undefined;

export type HttpRequestConfig = {
  path: string;
  method?: HttpMethod;
  headers?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
};

export type HttpClient = {
  requestRaw: (config: HttpRequestConfig) => Promise<Response>;
  request: <T>(config: HttpRequestConfig) => Promise<T>;
  get: <T>(
    path: string,
    options?: Omit<HttpRequestConfig, "path" | "method">
  ) => Promise<T>;
  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestConfig, "path" | "method" | "body">
  ) => Promise<T>;
  put: <T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestConfig, "path" | "method" | "body">
  ) => Promise<T>;
  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<HttpRequestConfig, "path" | "method" | "body">
  ) => Promise<T>;
  delete: <T>(
    path: string,
    options?: Omit<HttpRequestConfig, "path" | "method">
  ) => Promise<T>;
};

const isAbsoluteUrl = (value: string) => /^https?:\/\//i.test(value);

const withQuery = (
  path: string,
  query: Record<string, QueryValue> | undefined
): string => {
  if (!query || Object.keys(query).length === 0) {
    return path;
  }
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `${path}${path.includes("?") ? "&" : "?"}${qs}` : path;
};

const parseResponse = async (res: Response) => {
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  try {
    return await res.text();
  } catch {
    return null;
  }
};

const toApiError = (status: number, payload: unknown) => {
  const message =
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof (payload as { message?: unknown }).message === "string"
      ? ((payload as { message: string }).message ?? "Request failed")
      : "Request failed";
  return new ApiError(status, message, payload);
};

export const createNestHttpClient = (): HttpClient => {
  const requestRaw = async (rawConfig: HttpRequestConfig): Promise<Response> => {
    const config: HttpRequestConfig = {
      method: rawConfig.method ?? "GET",
      credentials: rawConfig.credentials ?? "omit",
      ...rawConfig,
    };

    const requestPath = withQuery(config.path, config.query);
    if (typeof window !== "undefined") {
      const seedDebug = (window as any).__N0_SEED_DEBUG as
        | { projectId?: string; startedAt?: number }
        | undefined;
      if (seedDebug?.projectId) {
        console.warn("[N0 Seed Debug] Non-generate API call during seed flow", {
          path: requestPath,
          method: config.method,
          projectId: seedDebug.projectId,
        });
      }
    }
    const isFormDataBody =
      typeof FormData !== "undefined" && config.body instanceof FormData;
    const headers = { ...(config.headers ?? {}) };
    const hasExplicitContentType = Object.keys(headers).some(
      (key) => key.toLowerCase() === "content-type"
    );
    if (!isFormDataBody && !hasExplicitContentType) {
      headers["Content-Type"] = "application/json";
    }
    const requestBody =
      config.body === undefined
        ? undefined
        : isFormDataBody
        ? (config.body as FormData)
        : JSON.stringify(config.body);

    const requestUrl = isAbsoluteUrl(requestPath) ? requestPath : buildApiUrl(requestPath);
    const res = await fetch(requestUrl, {
      method: config.method,
      headers,
      body: requestBody,
      signal: config.signal,
      credentials: config.credentials,
    });

    if (!res.ok) {
      const payload = await parseResponse(res);
      throw toApiError(res.status, payload);
    }
    return res;
  };

  const request = async <T>(rawConfig: HttpRequestConfig): Promise<T> => {
    const res = await requestRaw(rawConfig);
    const payload = await parseResponse(res);
    return payload as T;
  };

  return {
    requestRaw,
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
