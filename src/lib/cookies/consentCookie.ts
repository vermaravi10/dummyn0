import type { ConsentState } from "./consent";

export const CONSENT_COOKIE_NAME = "cookie-consent";
const CONSENT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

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
  encodeURIComponent(JSON.stringify(consent));

export const readConsentCookie = (): ConsentState | null => {
  if (typeof document === "undefined") {
    return null;
  }

  const cookie = document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${CONSENT_COOKIE_NAME}=`));

  if (!cookie) {
    return null;
  }

  return parseConsentCookieValue(cookie.split("=")[1]);
};

export const writeConsentCookie = (consent: ConsentState) => {
  if (typeof document === "undefined") {
    return;
  }

  document.cookie = [
    `${CONSENT_COOKIE_NAME}=${serializeConsentCookieValue(consent)}`,
    "Path=/",
    `Max-Age=${CONSENT_COOKIE_MAX_AGE}`,
    "SameSite=Lax",
  ].join("; ");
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
