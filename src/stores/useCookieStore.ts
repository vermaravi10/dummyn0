"use client";

import { create } from "zustand";
import { apiFetch } from "@/lib/api/client";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import {
  buildConsent,
  consentToUpdates,
  defaultConsent,
  type ConsentUpdates,
  type ConsentState,
  type OptionalConsentKey,
} from "@/lib/cookies/consent";
import {
  ensureConsentVisitorId,
  writeConsentCookie,
} from "@/lib/cookies/consentCookie";
import { useUserStore } from "@/stores/user.store";

type CookieModalView = "summary" | "preferences";
type ConsentDecision = "accept_all" | "reject_all" | "custom";

type ConsentApiEnvelope<T> = {
  data?: T;
};

type CurrentVersionData = {
  showBanner: boolean;
  versionId: string | null;
};

type ActiveConsentPayload = {
  consent: ConsentState | null;
  versionId: string | null;
};

type CookieStore = {
  consent: ConsentState;
  draftPreferences: ConsentUpdates;
  hasHydrated: boolean;
  modalOpen: boolean;
  modalView: CookieModalView;

  cookieId: string;
  versionId: string | null;

  initialize: (initialConsent: ConsentState | null) => Promise<void>;
  acceptAll: () => Promise<void>;
  declineAll: () => Promise<void>;
  acceptDraftPreferences: () => Promise<void>;
  setDraftPreference: (key: OptionalConsentKey, value: boolean) => void;
  openPreferences: () => void;
  collapsePreferences: () => void;
  closePreferences: () => void;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;

const asBool = (v: unknown) => (typeof v === "boolean" ? v : null);
const asStr = (v: unknown) =>
  typeof v === "string" && v.trim() ? v : null;

const unwrap = <T>(v: ConsentApiEnvelope<T> | T): T => {
  if (isRecord(v) && "data" in v) {
    const envelope = v as ConsentApiEnvelope<T>;
    return envelope.data ?? (v as T);
  }
  return v as T;
};

const buildQuery = (cookieId: string) => {
  const q = new URLSearchParams();
  q.set("cookieId", cookieId);
  return q.toString();
};

const readCurrentVersion = async (
  cookieId: string,
): Promise<CurrentVersionData | null> => {
  const res = await apiFetch(
    `${NEST_ENDPOINTS.access.consentCurrentVersion}?${buildQuery(cookieId)}`,
  );

  const data = unwrap(res);
  if (!isRecord(data)) return null;

  return {
    showBanner: asBool(data.showBanner) ?? true,
    versionId: asStr(data.versionId),
  };
};

const readActiveConsent = async (
  cookieId: string,
): Promise<ActiveConsentPayload | null> => {
  const res = await apiFetch(
    `${NEST_ENDPOINTS.access.cookieConsentActive}?${buildQuery(cookieId)}`,
  );

  const data = unwrap(res);
  if (!isRecord(data) || asBool(data.hasActiveConsent) !== true) return null;

  const active = isRecord(data.activeConsent) ? data.activeConsent : null;
  if (!active) return null;

  const categories = active.categories as any;

  const consent: ConsentState = {
    essential: true,
    analytics: !!categories?.analytics,
    advertising: !!categories?.advertising,
    personalization: !!categories?.personalization,
    consentGiven: !!categories?.consentGiven,
  };

  const versionId = isRecord(active.version)
    ? asStr(active.version.id)
    : null;

  return { consent, versionId };
};

const saveConsent = async (
  cookieId: string,
  decision: ConsentDecision,
  consent: ConsentState,
  versionId: string | null
) => {
  const body: Record<string, unknown> = {
    cookieId,
    decision,
  };

  if (versionId) body.versionId = versionId;

  if (decision === "custom") {
    body.categories = {
      essential: true,
      analytics: consent.analytics,
      advertising: consent.advertising,
      personalization: consent.personalization,
      consentGiven:
        consent.analytics &&
        consent.advertising &&
        consent.personalization,
    };
  }

  await apiFetch(NEST_ENDPOINTS.access.consentSave, {
    method: "POST",
    body,
  });
};

export const useCookieStore = create<CookieStore>((set, get) => ({
  consent: defaultConsent,
  draftPreferences: consentToUpdates(defaultConsent),
  hasHydrated: false,
  modalOpen: false,
  modalView: "summary",

  cookieId: "",
  versionId: null,

initialize: async (initialConsent) => {
  const cookieId = ensureConsentVisitorId();

  const [current, active] = await Promise.all([
    readCurrentVersion(cookieId).catch(() => null),
    readActiveConsent(cookieId).catch(() => null),
  ]);

  const isFirstTime = !active;

  const consent: ConsentState = isFirstTime
    ? {
        essential: true,
        analytics: true,
        advertising: true,
        personalization: true,
        consentGiven: false,
      }
    : active.consent ?? initialConsent ?? defaultConsent;

  const versionId = current?.versionId ?? active?.versionId ?? null;

  writeConsentCookie(consent);

  set({
    consent,
    draftPreferences: consentToUpdates(consent),
    hasHydrated: true,
    modalOpen: current?.showBanner ?? true,
    cookieId,
    versionId,
  });
},

  acceptAll: async () => {
    const consent = buildConsent({
      analytics: true,
      advertising: true,
      personalization: true,
    });

    writeConsentCookie(consent);
    set({ consent, modalOpen: false });

    await saveConsent(
      get().cookieId,
      "accept_all",
      consent,
      get().versionId
    );
  },

  declineAll: async () => {
    const consent = buildConsent({
      analytics: false,
      advertising: false,
      personalization: false,
    });

    writeConsentCookie(consent);
    set({ consent, modalOpen: false });

    await saveConsent(
      get().cookieId,
      "reject_all",
      consent,
      get().versionId
    );
  },

  acceptDraftPreferences: async () => {
    const consent = buildConsent(get().draftPreferences);

    writeConsentCookie(consent);
    set({ consent, modalOpen: false });

    await saveConsent(
      get().cookieId,
      "custom",
      consent,
      get().versionId
    );
  },

  setDraftPreference: (key, value) =>
    set((s) => ({
      draftPreferences: { ...s.draftPreferences, [key]: value },
    })),

  openPreferences: () =>
    set((s) => ({
      modalOpen: true,
      modalView: "preferences",
      draftPreferences: consentToUpdates(s.consent),
    })),

  collapsePreferences: () =>
    set({ modalOpen: true, modalView: "summary" }),

  closePreferences: () =>
    set({ modalOpen: false, modalView: "summary" }),
}));