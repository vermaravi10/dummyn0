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

export const classifyAuthLinkFailure = (
  error: unknown,
  token?: string | null,
): Exclude<AuthLinkStatus, "valid"> => {
  if (token && isTokenExpiredByTimestamp(token)) {
    return "expired";
  }

  const normalized = toAppError(error, { scope: "auth" });
  const detailsText =
    normalized.details && typeof normalized.details === "object"
      ? JSON.stringify(normalized.details)
      : "";
  const text = `${normalized.message} ${normalized.code} ${detailsText}`
    .toLowerCase()
    .trim();

  if (EXPIRED_HINTS.some((hint) => text.includes(hint))) {
    return "expired";
  }

  if (INVALID_HINTS.some((hint) => text.includes(hint))) {
    return "invalid";
  }

  return "invalid";
};
