"use client";

import { create } from "zustand";
import { writeConsentCookie } from "@/lib/cookies/consentCookie";
import {
  buildConsent,
  consentToUpdates,
  defaultConsent,
  type ConsentUpdates,
  type ConsentState,
  type OptionalConsentKey,
} from "@/lib/cookies/consent";

export type CookieModalView = "summary" | "preferences";

type CookieStore = {
  consent: ConsentState;
  draftPreferences: ConsentUpdates;
  hasHydrated: boolean;
  modalOpen: boolean;
  modalView: CookieModalView;
  initialize: (initialConsent: ConsentState | null) => void;
  acceptAll: () => void;
  declineAll: () => void;
  acceptDraftPreferences: () => void;
  setDraftPreference: (key: OptionalConsentKey, value: boolean) => void;
  openPreferences: () => void;
  collapsePreferences: () => void;
  closePreferences: () => void;
};

export const useCookieStore = create<CookieStore>((set) => ({
  consent: defaultConsent,
  draftPreferences: consentToUpdates(defaultConsent),
  hasHydrated: false,
  modalOpen: false,
  modalView: "summary",

  initialize: (initialConsent) =>
    set(() => {
      const consent = initialConsent ?? defaultConsent;
      const consentGiven = initialConsent?.consentGiven ?? false;

      return {
        consent,
        draftPreferences: consentToUpdates(consent),
        hasHydrated: true,
        modalOpen: !consentGiven,
        modalView: "summary",
      };
    }),

  acceptAll: () => {
    const consent = buildConsent({
      analytics: true,
      advertising: true,
      personalization: true,
    });
    writeConsentCookie(consent);

    set({
      consent,
      draftPreferences: consentToUpdates(consent),
      modalOpen: false,
      modalView: "summary",
    });
  },

  declineAll: () => {
    const consent = buildConsent({
      analytics: false,
      advertising: false,
      personalization: false,
    });
    writeConsentCookie(consent);

    set({
      consent,
      draftPreferences: consentToUpdates(consent),
      modalOpen: false,
      modalView: "summary",
    });
  },

  acceptDraftPreferences: () =>
    set((state) => {
      const consent = buildConsent(state.draftPreferences);
      writeConsentCookie(consent);

      return {
        consent,
        draftPreferences: consentToUpdates(consent),
        modalOpen: false,
        modalView: "summary",
      };
    }),

  setDraftPreference: (key, value) =>
    set((state) => ({
      draftPreferences: {
        ...state.draftPreferences,
        [key]: value,
      },
    })),

  openPreferences: () =>
    set((state) => ({
      modalOpen: true,
      modalView: "preferences",
      draftPreferences: consentToUpdates(state.consent),
    })),

  collapsePreferences: () =>
    set((state) => ({
      modalOpen: true,
      modalView: "summary",
      draftPreferences: consentToUpdates(state.consent),
    })),

  closePreferences: () =>
    set((state) => ({
      modalOpen: false,
      modalView: "summary",
      draftPreferences: consentToUpdates(state.consent),
    })),
}));
