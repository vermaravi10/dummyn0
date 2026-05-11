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
import { Button } from "@/components/ui/button";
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
  const collapsePreferences = useCookieStore((state) => state.collapsePreferences);
  const closePreferences = useCookieStore((state) => state.closePreferences);
  const draftPreferences = useCookieStore((state) => state.draftPreferences);
  const declineAll = useCookieStore((state) => state.declineAll);
  const modalOpen = useCookieStore((state) => state.modalOpen);
  const modalView = useCookieStore((state) => state.modalView);
  const openPreferences = useCookieStore((state) => state.openPreferences);
  const setDraftPreference = useCookieStore((state) => state.setDraftPreference);
  const preferencesOpen = modalView === "preferences";
  const handleAccept = () => {
    const action = preferencesOpen ? acceptDraftPreferences : acceptAll;
    void action().catch((error) => {
      // Recover from optimistic-close failures by showing the summary banner again.
      collapsePreferences();
      console.error("[cookies] failed to persist consent", error);
    });
  };

  return (
    <Dialog open={modalOpen} onOpenChange={() => {}} modal={false}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          COOKIE_MODAL_CLASS_NAMES.contentBase,
          preferencesOpen
            ? COOKIE_MODAL_CLASS_NAMES.contentPreferencesSpacing
            : COOKIE_MODAL_CLASS_NAMES.contentBannerSpacing,
        )}
        overlayClassName={cn(
          COOKIE_MODAL_CLASS_NAMES.overlay,
          "pointer-events-none bg-transparent"
        )}
      >
        <DialogHeader
          className={cn(
            COOKIE_MODAL_CLASS_NAMES.header,
            preferencesOpen && COOKIE_MODAL_CLASS_NAMES.headerWithBorder
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-0">
              <DialogTitle className={COOKIE_MODAL_CLASS_NAMES.title}>
                {preferencesOpen
                  ? COOKIE_COPY.storagePreferencesTitle
                  : COOKIE_COPY.bannerTitle}
              </DialogTitle>
              <DialogDescription
                className={cn(
                  COOKIE_MODAL_CLASS_NAMES.description,
                  preferencesOpen ? "mt-5" : "mt-6"
                )}
              >
                {COOKIE_COPY.bannerDescription}{" "}
                {preferencesOpen ? (
                  <Link href="/" className="text-inherit no-underline">
                    {COOKIE_COPY.cookiePolicyLabel}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={COOKIE_MODAL_CLASS_NAMES.managePreferencesLink}
                    onClick={openPreferences}
                  >
                    {COOKIE_COPY.managePreferencesLabel}
                  </button>
                )}
              </DialogDescription>
            </div>

            <button
              type="button"
              aria-label={COOKIE_COPY.closePreferencesAriaLabel}
              onClick={closePreferences}
              className={COOKIE_MODAL_CLASS_NAMES.closeButton}
            >
              <X className="h-5 w-5 stroke-[2.25]" />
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
            <Button
              type="button"
              variant="click-chip"
              size="click-chip"
              onClick={declineAll}
              className="w-full min-w-0"
            >
              {COOKIE_COPY.declineLabel}
            </Button>

            <Button
              type="button"
              variant="primary"
              size="click-chip"
              onClick={handleAccept}
              className="w-full min-w-0"
            >
              {preferencesOpen ? "Accept All" : COOKIE_COPY.acceptAllLabel}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
