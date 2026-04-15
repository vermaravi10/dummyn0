import { sessionBoundary } from "@/lib/auth/session-boundary";
import { resolveApiBaseUrlForPath } from "@/lib/api/base-url";

const DEFAULT_HEADERS: Record<string, string> = {
  "Content-Type": "application/json",
};

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: unknown;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
};

export async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token =
    sessionBoundary.auth.getAccessToken();
  const hasAuthHeader =
    Boolean(opts.headers?.Authorization) ||
    Boolean((opts.headers as Record<string, string> | undefined)?.authorization);
  const authHeader: Record<string, string> =
    token && !hasAuthHeader ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${resolveApiBaseUrlForPath(path)}${path}`, {
    method: opts.method ?? "GET",
    headers: { ...DEFAULT_HEADERS, ...authHeader, ...opts.headers },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
    credentials: opts.credentials ?? "include",
  });

  const payload = await safeJson(res);

  if (!res.ok) {
    throw new ApiError(res.status, (payload as any)?.message ?? "Request failed", payload);
  }

  return payload as T;
}

async function safeJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}
