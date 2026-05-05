import { sessionBoundary } from "@/lib/auth/session-boundary";
import { buildApiUrl } from "@/lib/api/base-url";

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
  includeAuth?: boolean;
};

const getErrorMessage = (payload: unknown) => {
  if (
    payload &&
    typeof payload === "object" &&
    "message" in payload &&
    typeof (payload as { message?: unknown }).message === "string"
  ) {
    return (payload as { message: string }).message;
  }
  return "Request failed";
};

export async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const token = sessionBoundary.auth.getAccessToken();
  const includeAuth = opts.includeAuth ?? true;
  const hasAuthHeader =
    Boolean(opts.headers?.Authorization) ||
    Boolean((opts.headers as Record<string, string> | undefined)?.authorization);
  const authHeader: Record<string, string> =
    includeAuth && token && !hasAuthHeader ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(buildApiUrl(path), {
    method: opts.method ?? "GET",
    headers: { ...DEFAULT_HEADERS, ...authHeader, ...opts.headers },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    signal: opts.signal,
    credentials: opts.credentials ?? "include",
  });

  const payload = await safeJson(res);

  if (!res.ok) {
    throw new ApiError(res.status, getErrorMessage(payload), payload);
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
