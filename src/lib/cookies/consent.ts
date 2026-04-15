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
  analytics: false,
  advertising: false,
  personalization: false,
  consentGiven: false,
};

export const buildConsent = (
  updates: ConsentUpdates,
  consentGiven = true
): ConsentState => ({
  essential: true,
  consentGiven,
  analytics: updates.analytics ?? false,
  advertising: updates.advertising ?? false,
  personalization: updates.personalization ?? false,
});

export const consentToUpdates = (consent: ConsentState): ConsentUpdates => ({
  analytics: consent.analytics,
  advertising: consent.advertising,
  personalization: consent.personalization,
});
