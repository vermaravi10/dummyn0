import { ApiError } from "./client";
import { AUTH_ENDPOINTS } from "./endpoint";
import { sessionBoundary } from "@/lib/auth/session-boundary";

const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const ACCESS_TOKEN_KEY = sessionBoundary.storage.keys.accessToken;
const REFRESH_TOKEN_KEY = sessionBoundary.storage.keys.refreshToken;
const EXPIRES_AT_KEY = sessionBoundary.storage.keys.tokenExpiry;
const TOKEN_REFRESH_BUFFER_MS = 30_000;

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
};

const safeJson = async (res: Response) => {
  try {
    return await res.json();
  } catch {
    return null;
  }
};

const getStorage = () => (typeof window !== "undefined" ? window.localStorage : null);

export const getStoredTokens = () => {
  const storage = getStorage();
  if (!storage) {
    return { accessToken: null, refreshToken: null, expiresAt: null };
  }
  const accessToken = storage.getItem(ACCESS_TOKEN_KEY);
  const refreshTokenRaw = storage.getItem(REFRESH_TOKEN_KEY);
  const refreshToken = refreshTokenRaw && refreshTokenRaw.trim().length > 0 ? refreshTokenRaw : null;
  const expiresAtRaw = storage.getItem(EXPIRES_AT_KEY);
  let expiresAt = expiresAtRaw ? Number(expiresAtRaw) : null;
  if (expiresAt && expiresAt > 1_000_000_000_000) {
    expiresAt = Math.floor(expiresAt / 1000);
  }
  return { accessToken, refreshToken, expiresAt };
};

const resolveExpiresAt = (payload: TokenResponse) => {
  if (Number.isFinite(payload.expires_at)) {
    return payload.expires_at as number;
  }
  if (Number.isFinite(payload.expires_in)) {
    return Math.floor(Date.now() / 1000) + (payload.expires_in as number);
  }
  return null;
};

export const storeTokens = (payload: TokenResponse | null) => {
  const storage = getStorage();
  if (!storage) return;
  if (!payload) {
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
    storage.removeItem(EXPIRES_AT_KEY);
    return;
  }
  storage.setItem(ACCESS_TOKEN_KEY, payload.access_token);
  if (payload.refresh_token) {
    storage.setItem(REFRESH_TOKEN_KEY, payload.refresh_token);
  }
  const expiresAt = resolveExpiresAt(payload);
  if (expiresAt !== null) {
    storage.setItem(EXPIRES_AT_KEY, String(expiresAt));
  } else {
    storage.removeItem(EXPIRES_AT_KEY);
  }
};

export const clearStoredTokens = () => storeTokens(null);

let refreshPromise: Promise<TokenResponse> | null = null;
const refreshAccessToken = async (refreshToken: string): Promise<TokenResponse> => {
  const trimmed = refreshToken.trim();
  if (!trimmed) {
    throw new ApiError(401, "Missing refresh token");
  }
  const res = await fetch(AUTH_ENDPOINTS.refresh, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: trimmed }),
  });
  const payload = (await safeJson(res)) as TokenResponse | { error?: string; message?: string };
  if (!res.ok || !payload || !("access_token" in payload)) {
    const message = (payload as any)?.error || (payload as any)?.message || "Token refresh failed";
    throw new ApiError(res.status, message, payload);
  }
  return payload as TokenResponse;
};

export const getValidAccessToken = async () => {
  const { accessToken, refreshToken, expiresAt } = getStoredTokens();
  if (!accessToken) {
    throw new ApiError(401, "No active session");
  }
  if (!expiresAt) {
    return accessToken;
  }
  const expiresAtMs = expiresAt * 1000;
  if (Date.now() < expiresAtMs - TOKEN_REFRESH_BUFFER_MS) {
    return accessToken;
  }
  if (!refreshToken) {
    throw new ApiError(401, "Session expired");
  }
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken(refreshToken).finally(() => {
      refreshPromise = null;
    });
  }
  try {
    const refreshed = await refreshPromise;
    storeTokens(refreshed);
    return refreshed.access_token;
  } catch (err) {
    clearStoredTokens();
    throw err;
  }
};

export const buildSupabaseHeaders = (token: string) => ({
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${token}`,
});

export const buildSupabaseAuthHeaders = async () => {
  const token = await getValidAccessToken();
  return buildSupabaseHeaders(token);
};

export { SUPABASE_ANON_KEY as supabaseAnonKey };
