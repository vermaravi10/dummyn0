export type CookiePreferences = {
  essential: true;
  analytics: boolean;
  advertising: boolean;
  personalization: boolean;
};

export type OptionalConsentKey = keyof Omit<CookiePreferences, "essential">;

export type ConsentState = CookiePreferences & {
  consentGiven: boolean;
};

export type ConsentUpdates = Partial<Omit<CookiePreferences, "essential">>;

export const defaultConsent: ConsentState = {
  essential: true,
  analytics: true,
  advertising: true,
  personalization: true,
  consentGiven: true,
};

export const buildConsent = (
  updates: ConsentUpdates,
  consentGiven = true
): ConsentState => ({
  essential: true,
  consentGiven,
  analytics: updates.analytics ?? true,
  advertising: updates.advertising ?? true,
  personalization: updates.personalization ?? true,
});

export const consentToUpdates = (consent: ConsentState): ConsentUpdates => ({
  analytics: consent.analytics,
  advertising: consent.advertising,
  personalization: consent.personalization,
});
