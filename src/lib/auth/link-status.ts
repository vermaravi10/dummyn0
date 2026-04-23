import { toAppError } from "@/lib/errors/app-error";

export type AuthLinkStatus = "valid" | "invalid" | "expired";

const EXPIRED_HINTS = ["expired", "token_expired", "link_expired"];
const INVALID_HINTS = [
  "invalid",
  "already used",
  "already been used",
  "used",
  "consumed",
  "malformed",
  "broken",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Extracts the backend-provided `errors` hint from an API error payload.
 * The auth service contract returns one of: "used" | "invalid" | "expired".
 */
const extractErrorsHint = (details: unknown): string => {
  if (!isRecord(details)) return "";
  const raw = details.errors;
  if (typeof raw === "string") return raw.toLowerCase().trim();
  if (Array.isArray(raw)) {
    const first = raw.find((item) => typeof item === "string");
    return typeof first === "string" ? first.toLowerCase().trim() : "";
  }
  return "";
};

const safeBase64UrlDecode = (value: string): string | null => {
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padding = normalized.length % 4;
    const withPadding =
      padding > 0 ? `${normalized}${"=".repeat(4 - padding)}` : normalized;
    if (typeof window !== "undefined" && typeof window.atob === "function") {
      return window.atob(withPadding);
    }
    return null;
  } catch {
    return null;
  }
};

const getJwtExpiryMs = (token: string): number | null => {
  const parts = token.split(".");
  if (parts.length < 2) return null;
  const payloadRaw = safeBase64UrlDecode(parts[1]);
  if (!payloadRaw) return null;

  try {
    const payload = JSON.parse(payloadRaw) as { exp?: unknown };
    if (typeof payload.exp !== "number") return null;
    return payload.exp * 1000;
  } catch {
    return null;
  }
};

export const isTokenExpiredByTimestamp = (token: string): boolean => {
  if (!token) return false;
  const expiryMs = getJwtExpiryMs(token);
  if (!expiryMs) return false;
  return Date.now() >= expiryMs;
};

/**
 * Attempts to classify an API error as a link-specific failure.
 * Returns `null` when the error is unrelated to the link (e.g. network, 5xx),
 * so callers can surface a generic inline error instead of an error screen.
 */
export const tryClassifyAuthLinkFailure = (
  error: unknown,
  token?: string | null,
): Exclude<AuthLinkStatus, "valid"> | null => {
  const normalized = toAppError(error, { scope: "auth" });

  // Primary signal: backend contract returns `errors: "used" | "invalid" | "expired"`.
  const errorsHint = extractErrorsHint(normalized.details);
  if (errorsHint === "expired") return "expired";
  if (errorsHint === "invalid" || errorsHint === "used") return "invalid";

  if (token && isTokenExpiredByTimestamp(token)) {
    return "expired";
  }

  // Legacy free-text fallback: only act on 4xx responses so unrelated server
  // errors (network/5xx) don't get misclassified as link problems.
  const is4xx =
    typeof normalized.status === "number" &&
    normalized.status >= 400 &&
    normalized.status < 500;
  if (!is4xx) return null;

  const detailsText = normalized.details ? JSON.stringify(normalized.details) : "";
  const text = `${normalized.message} ${normalized.code} ${detailsText}`
    .toLowerCase()
    .trim();

  if (EXPIRED_HINTS.some((hint) => text.includes(hint))) {
    return "expired";
  }

  if (INVALID_HINTS.some((hint) => text.includes(hint))) {
    return "invalid";
  }

  return null;
};

/**
 * Like {@link tryClassifyAuthLinkFailure} but never returns `null` — defaults
 * to "invalid" when classification is inconclusive. Keep for callers that
 * always want to fall back to an error screen.
 */
export const classifyAuthLinkFailure = (
  error: unknown,
  token?: string | null,
): Exclude<AuthLinkStatus, "valid"> =>
  tryClassifyAuthLinkFailure(error, token) ?? "invalid";
