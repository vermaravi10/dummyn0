"use client";

import Link from "next/link";
import { X } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { OptionalConsentKey } from "@/lib/cookies/consent";
import { useCookieStore } from "@/stores/useCookieStore";
import { CookieToggle } from "./CookieToggle";
import {
  COOKIE_COPY,
  COOKIE_MODAL_CLASS_NAMES,
  COOKIE_PREFERENCE_ITEMS,
} from "./constants";
import { cn } from "@/lib/utils";

type CookiePreferenceSectionProps = {
  checked: boolean;
  description: string;
  isRequired?: boolean;
  title: string;
  onCheckedChange?: (nextChecked: boolean) => void;
};

function CookiePreferenceSection({
  checked,
  description,
  isRequired = false,
  title,
  onCheckedChange,
}: CookiePreferenceSectionProps) {
  return (
    <section className={COOKIE_MODAL_CLASS_NAMES.section}>
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className={COOKIE_MODAL_CLASS_NAMES.sectionContent}>
          <h3 className={COOKIE_MODAL_CLASS_NAMES.sectionTitle}>{title}</h3>
          <p className={COOKIE_MODAL_CLASS_NAMES.sectionDescription}>{description}</p>
        </div>

        <CookieToggle
          checked={checked}
          disabled={isRequired}
          onCheckedChange={isRequired ? undefined : onCheckedChange}
        />
      </div>
    </section>
  );
}

export default function CookieConsentModal() {
  const acceptDraftPreferences = useCookieStore(
    (state) => state.acceptDraftPreferences
  );
  const acceptAll = useCookieStore((state) => state.acceptAll);
  const closePreferences = useCookieStore((state) => state.closePreferences);
  const consent = useCookieStore((state) => state.consent);
  const draftPreferences = useCookieStore((state) => state.draftPreferences);
  const declineAll = useCookieStore((state) => state.declineAll);
  const modalOpen = useCookieStore((state) => state.modalOpen);
  const modalView = useCookieStore((state) => state.modalView);
  const openPreferences = useCookieStore((state) => state.openPreferences);
  const setDraftPreference = useCookieStore((state) => state.setDraftPreference);
  const preferencesOpen = modalView === "preferences";
  const handleClose = () => {
    if (!consent.consentGiven) {
      declineAll();
      return;
    }

    closePreferences();
  };

  return (
    <Dialog open={modalOpen} onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          COOKIE_MODAL_CLASS_NAMES.contentBase,
          // preferencesOpen
          //   ? COOKIE_MODAL_CLASS_NAMES.contentPreferences
          //   : COOKIE_MODAL_CLASS_NAMES.contentSummary
        )}
        overlayClassName={COOKIE_MODAL_CLASS_NAMES.overlay}
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <DialogHeader
          className={cn(
            COOKIE_MODAL_CLASS_NAMES.header,
            preferencesOpen && COOKIE_MODAL_CLASS_NAMES.headerWithBorder
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <DialogTitle className={COOKIE_MODAL_CLASS_NAMES.title}>
                {preferencesOpen
                  ? COOKIE_COPY.storagePreferencesTitle
                  : COOKIE_COPY.bannerTitle}
              </DialogTitle>
              <DialogDescription className={COOKIE_MODAL_CLASS_NAMES.description}>
                {COOKIE_COPY.bannerDescription} {" "}
                <Link href="/privacy-policy" className="dark:text-[#E1E4E8]">
                  {preferencesOpen
                    ? COOKIE_COPY.cookiePolicyLabel
                    : COOKIE_COPY.privacyPolicyLabel}
                </Link>
              </DialogDescription>
              {!preferencesOpen && (
                <button
                  type="button"
                  className={COOKIE_MODAL_CLASS_NAMES.managePreferencesLink}
                  onClick={openPreferences}
                >
                  {COOKIE_COPY.managePreferencesLabel}
                </button>
              )}
            </div>

            <button
              type="button"
              aria-label={COOKIE_COPY.closePreferencesAriaLabel}
              onClick={handleClose}
              className={COOKIE_MODAL_CLASS_NAMES.closeButton}
            >
              <X className="h-4 w-4 stroke-[2.25]" />
            </button>
          </div>
        </DialogHeader>

        {preferencesOpen && (
          <div className={COOKIE_MODAL_CLASS_NAMES.body}>
            <div className={COOKIE_MODAL_CLASS_NAMES.preferenceSurface}>
              <p className={COOKIE_MODAL_CLASS_NAMES.preferenceIntro}>
                {COOKIE_COPY.bannerPreferencesIntro}
              </p>

              <div className={COOKIE_MODAL_CLASS_NAMES.preferenceList}>
                {COOKIE_PREFERENCE_ITEMS.map((item) => {
                  const checked =
                    item.key === "essential"
                      ? true
                      : Boolean(draftPreferences[item.key]);

                  return (
                    <CookiePreferenceSection
                      key={item.key}
                      checked={checked}
                      isRequired={item.required}
                      title={item.title}
                      description={item.description}
                      onCheckedChange={
                        item.required
                          ? undefined
                          : (nextChecked) =>
                              setDraftPreference(
                                item.key as OptionalConsentKey,
                                nextChecked
                              )
                      }
                    />
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div
          className={cn(
            COOKIE_MODAL_CLASS_NAMES.footer,
            preferencesOpen && COOKIE_MODAL_CLASS_NAMES.footerWithBorder
          )}
        >
          <div className={COOKIE_MODAL_CLASS_NAMES.footerActions}>
            <button
              type="button"
              onClick={declineAll}
              className={COOKIE_MODAL_CLASS_NAMES.footerDeclineButton}
            >
              {COOKIE_COPY.declineLabel}
            </button>

            <button
              type="button"
              onClick={() => {
                if (preferencesOpen) {
                  acceptDraftPreferences();
                  return;
                }

                acceptAll();
              }}
              className={COOKIE_MODAL_CLASS_NAMES.footerAcceptButton}
            >
              {COOKIE_COPY.acceptAllLabel}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
