"use client";

import { ReactNode, useEffect, useRef } from "react";

import { runScripts} from "@/lib/cookies/loadScripts";
import type { ConsentState } from "@/lib/cookies/consent";
import { useCookieStore } from "@/stores/useCookieStore";

import CookieConsentModal from "./CookieConsentModal";

type CookieProviderProps = {
  initialConsent?: ConsentState | null;
  children: ReactNode;
};

export default function CookieProvider({
  children,
  initialConsent = null,
}: CookieProviderProps) {
  const consent = useCookieStore((state) => state.consent);
  const hasHydrated = useCookieStore((state) => state.hasHydrated);
  const initialize = useCookieStore((state) => state.initialize);
  const modalOpen = useCookieStore((state) => state.modalOpen);
  const appliedConsentKeyRef = useRef<string | null>(null);

  useEffect(() => {
    void initialize(initialConsent);
  }, [initialConsent, initialize]);

  useEffect(() => {
    if (!hasHydrated || !consent.consentGiven) {
      return;
    }

    const consentKey = JSON.stringify(consent);
    if (appliedConsentKeyRef.current === consentKey) {
      return;
    }

    appliedConsentKeyRef.current = consentKey;
    runScripts(consent);
  }, [consent, hasHydrated]);

  return (
    <>
      {children}
      {hasHydrated && modalOpen && <CookieConsentModal />}
    </>
  );
}
