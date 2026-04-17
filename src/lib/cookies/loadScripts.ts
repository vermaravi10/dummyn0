import type { ConsentState } from "@/lib/cookies/consent";

type ConsentCategory = keyof Pick<
  ConsentState,
  "analytics" | "advertising" | "personalization"
>;

let appliedConsent: ConsentState | null = null;

type ConsentHandlers = Record<ConsentCategory, { enable: () => void; disable: () => void }>;

const noop = () => {};

const cookieHandlers: ConsentHandlers = {
  analytics: { enable: noop, disable: noop },
  advertising: { enable: noop, disable: noop },
  personalization: { enable: noop, disable: noop },
};

export const configureConsentHandlers = (handlers: Partial<ConsentHandlers>) => {
  (Object.keys(handlers) as ConsentCategory[]).forEach((category) => {
    const nextHandler = handlers[category];
    if (!nextHandler) {
      return;
    }

    cookieHandlers[category] = nextHandler;
  });
};

export const runScripts = (consent: ConsentState) => {
  (Object.keys(cookieHandlers) as ConsentCategory[]).forEach((category) => {
    const wasEnabled = appliedConsent?.[category] ?? false;
    const isEnabled = consent[category];

    if (!wasEnabled && isEnabled) {
      cookieHandlers[category].enable();
    }

    if (wasEnabled && !isEnabled) {
      cookieHandlers[category].disable();
    }
  });

  appliedConsent = consent;
};
