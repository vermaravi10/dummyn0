import type { ConsentState } from "./consent";

export const CONSENT_COOKIE_NAME = "cookie-consent";
export const CONSENT_VISITOR_COOKIE_NAME = "cookie-consent-visitor-id";
const CONSENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const readRawCookie = (name: string): string | null => {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`));

  if (!cookie) {
    return null;
  }

  return cookie.split("=")[1] ?? null;
};

const writeCookie = (name: string, value: string, maxAge: number) => {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "SameSite=Lax",
  ].join("; ");
};

const createVisitorId = (): string => {
  if (typeof globalThis !== "undefined" && globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const normalizeConsent = (value: unknown): ConsentState | null => {
  if (!value || typeof value !== "object") {
    return null;
  }

  const consent = value as Partial<ConsentState>;

  if (
    typeof consent.analytics !== "boolean" ||
    typeof consent.advertising !== "boolean" ||
    typeof consent.personalization !== "boolean" ||
    typeof consent.consentGiven !== "boolean"
  ) {
    return null;
  }

  return {
    essential: true,
    analytics: consent.analytics,
    advertising: consent.advertising,
    personalization: consent.personalization,
    consentGiven: consent.consentGiven,
  };
};

export const parseConsentCookieValue = (
  rawValue: string | null | undefined
): ConsentState | null => {
  if (!rawValue) {
    return null;
  }

  try {
    return normalizeConsent(JSON.parse(decodeURIComponent(rawValue)));
  } catch {
    return null;
  }
};

export const serializeConsentCookieValue = (consent: ConsentState) =>
  JSON.stringify(consent);

export const readConsentCookie = (): ConsentState | null => {
  return parseConsentCookieValue(readRawCookie(CONSENT_COOKIE_NAME));
};

export const writeConsentCookie = (consent: ConsentState) => {
  writeCookie(
    CONSENT_COOKIE_NAME,
    serializeConsentCookieValue(consent),
    CONSENT_COOKIE_MAX_AGE
  );
};

export const clearConsentCookie = () => {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = [
    `${CONSENT_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "SameSite=Lax",
  ].join("; ");
};

export const readConsentVisitorId = (): string | null => {
  const rawValue = readRawCookie(CONSENT_VISITOR_COOKIE_NAME);
  if (!rawValue) {
    return null;
  }

  try {
    const decodedValue = decodeURIComponent(rawValue).trim();
    return decodedValue.length > 0 ? decodedValue : null;
  } catch {
    return null;
  }
};

export const writeConsentVisitorId = (visitorId: string) => {
  const normalizedVisitorId = visitorId.trim();
  if (!normalizedVisitorId) {
    return;
  }
  writeCookie(
    CONSENT_VISITOR_COOKIE_NAME,
    normalizedVisitorId,
    CONSENT_COOKIE_MAX_AGE
  );
};

export const ensureConsentVisitorId = () => {
  const existingVisitorId = readConsentVisitorId();
  if (existingVisitorId) {
    return existingVisitorId;
  }

  const newVisitorId = createVisitorId();
  writeConsentVisitorId(newVisitorId);
  return newVisitorId;
};
