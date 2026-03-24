"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";

import { assetPath } from "@/lib/assetPath";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AICustomizeModal } from "@/components/Settings/Domains/AICustomizeModal";

type VisibilityOption = "workspace" | "anyone" | "only-me";

type PublishView = "publish" | "website-info";

interface PublishFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  isMobile: boolean;
}

const TAKEN_DOMAINS = new Set([
  "test_project1245tl",
  "test-project-url",
  "demo",
]);

const VISIBILITY_LABELS: Record<VisibilityOption, string> = {
  workspace: "Workspace",
  anyone: "Anyone",
  "only-me": "Only Me",
};

interface WebsiteInfoState {
  label: string;
  description: string;
  shareImagePreview: string | null;
}

function normalizeDomainLabel(input: string) {
  return input.trim().toLowerCase();
}

function PublishBody({
  projectName,
  isMobile,
  onClose,
  onWebsiteInfoDirtyChange,
  forceShowUnsavedWarning,
  onClearUnsavedWarning,
}: {
  projectName: string;
  isMobile: boolean;
  onClose: () => void;
  onWebsiteInfoDirtyChange?: (dirty: boolean) => void;
  forceShowUnsavedWarning?: boolean;
  onClearUnsavedWarning?: () => void;
}) {
  const [view, setView] = useState<PublishView>("publish");
  const [urlPrefix, setUrlPrefix] = useState("text_project-url");
  const [urlDraft, setUrlDraft] = useState("text_project-url");
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [visibility, setVisibility] = useState<VisibilityOption>("only-me");
  const [isPublishing, setIsPublishing] = useState(false);
  const [customDomains, setCustomDomains] = useState<string[]>([]);
  const [primaryDomain, setPrimaryDomain] = useState<string>(
    "text_project-url.n0.app",
  );
  const [pendingPrimaryDomain, setPendingPrimaryDomain] = useState<
    string | null
  >(null);

  const [websiteInfo, setWebsiteInfo] = useState<WebsiteInfoState>({
    label: projectName || "NO New Project",
    description: "",
    shareImagePreview: null,
  });
  const [savedWebsiteInfo, setSavedWebsiteInfo] = useState<WebsiteInfoState>({
    label: projectName || "NO New Project",
    description: "",
    shareImagePreview: null,
  });

  const faviconInputRef = useRef<HTMLInputElement | null>(null);
  const shareImageInputRef = useRef<HTMLInputElement | null>(null);

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiContext, setAiContext] = useState<
    "favicon" | "description" | "share-image"
  >("favicon");

  const appDomain = `${urlPrefix}.n0.app`;
  const domainToCheck = normalizeDomainLabel(urlDraft);
  const domainTaken =
    domainToCheck.length > 0 && TAKEN_DOMAINS.has(domainToCheck);
  const isDomainAvailable = domainToCheck.length > 0 && !domainTaken;
  const canSaveDomain =
    urlDraft.trim().length > 0 &&
    !domainTaken &&
    normalizeDomainLabel(urlDraft) !== normalizeDomainLabel(urlPrefix);

  const allDomains = useMemo(() => {
    const domains = [appDomain, ...customDomains];
    return domains.filter((domain, idx) => domains.indexOf(domain) === idx);
  }, [appDomain, customDomains]);

  const primaryIsCustomDomain = customDomains.includes(primaryDomain);

  const websiteInfoDirty =
    websiteInfo.label !== savedWebsiteInfo.label ||
    websiteInfo.description !== savedWebsiteInfo.description ||
    websiteInfo.shareImagePreview !== savedWebsiteInfo.shareImagePreview;

  useEffect(() => {
    if (!copySuccess) return;
    const timeoutId = window.setTimeout(() => setCopySuccess(false), 5000);
    return () => window.clearTimeout(timeoutId);
  }, [copySuccess]);

  useEffect(() => {
    onWebsiteInfoDirtyChange?.(websiteInfoDirty);
  }, [websiteInfoDirty, onWebsiteInfoDirtyChange]);

  useEffect(() => {
    if (forceShowUnsavedWarning && websiteInfoDirty) {
      setView("website-info");
    }
  }, [forceShowUnsavedWarning, websiteInfoDirty]);

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopySuccess(true);
    } catch {
      setCopySuccess(false);
    }
  };

  const handlePublish = async () => {
    setIsPublishing(true);
    await new Promise((resolve) => window.setTimeout(resolve, 1200));
    setIsPublishing(false);
  };

  const handleSaveDomain = () => {
    if (!canSaveDomain) return;
    const nextPrefix = normalizeDomainLabel(urlDraft);
    const oldDomain = `${urlPrefix}.n0.app`;
    const nextDomain = `${nextPrefix}.n0.app`;

    setUrlPrefix(nextPrefix);
    setIsEditingUrl(false);

    if (primaryDomain === oldDomain) {
      setPrimaryDomain(nextDomain);
    }
  };

  const handleDiscardDomainEdit = () => {
    setUrlDraft(urlPrefix);
    setIsEditingUrl(false);
  };

  const handleAddCustomDomain = () => {
    const next = "alensoly.com";
    if (customDomains.includes(next)) return;
    setCustomDomains((prev) => [...prev, next]);
    setPrimaryDomain(next);
  };

  const requestSetPrimaryDomain = (nextDomain: string) => {
    if (nextDomain === primaryDomain) return;
    setPendingPrimaryDomain(nextDomain);
  };

  const handleConfirmPrimaryDomain = () => {
    if (!pendingPrimaryDomain) return;
    setPrimaryDomain(pendingPrimaryDomain);
    setPendingPrimaryDomain(null);
  };

  const showDomainSwitchDialog = Boolean(pendingPrimaryDomain);

  const handleFaviconChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setWebsiteInfo((prev) => ({
      ...prev,
      shareImagePreview: prev.shareImagePreview ?? url,
    }));
  };

  const handleShareImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setWebsiteInfo((prev) => ({
      ...prev,
      shareImagePreview: url,
    }));
  };

  return (
    <>
      <AICustomizeModal
        open={aiModalOpen}
        onOpenChange={setAiModalOpen}
        context={aiContext}
      />
      {view === "publish" ? (
        <div className="px-6 pt-4 pb-6">
          <h2 className="text-xl font-semibold text-[var(--n0-text-primary)] sr-only">
            Publish
          </h2>

          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold text-[var(--n0-text-primary)]">
              Publish your App
            </h3>
            <div className="flex items-center gap-1 text-[var(--n0-text-primary)]">
              <span className="text-sm font-semibold">URL</span>
              <CircleAlert className="w-4 h-4 text-[var(--n0-text-primary)]" />
            </div>
            <p className="text-xs text-[#8D949B]">
              Enter your URL, or leave empty to auto-generate.
            </p>
          </div>

          <div className="mt-3 rounded-[10px] border border-[#D8DEE8] bg-[#F4F6FB] px-3 py-2 flex items-center justify-between">
            {isEditingUrl ? (
              <>
                <input
                  value={urlDraft}
                  onChange={(event) => setUrlDraft(event.target.value)}
                  className="flex-1 bg-transparent text-base text-[var(--n0-text-primary)] outline-none placeholder:text-[#8D949B]"
                  placeholder="project-url"
                />
                <span className="text-sm text-[#8D949B]">.n0.app</span>
              </>
            ) : (
              <>
                <span className="text-base font-medium text-[var(--n0-text-primary)] truncate">
                  {appDomain}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(appDomain)}
                  className="ml-3 h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-white/80 transition-colors flex-shrink-0"
                  aria-label="Copy URL"
                >
                  {copySuccess ? (
                    <Check className="w-5 h-5 text-[#0E9F6E]" />
                  ) : (
                    <Copy className="w-5 h-5" />
                  )}
                </button>
              </>
            )}
          </div>

          <div className="h-8 mt-2">
            {isEditingUrl && domainTaken && (
              <p className="text-xs text-[var(--n0-text-danger)]">Domain already exists</p>
            )}
            {isEditingUrl && isDomainAvailable && (
              <p className="text-xs text-[#0E9F6E]">Domain Available</p>
            )}
          </div>

          <div className="flex items-center gap-2 mt-1">
            {isEditingUrl ? (
              <>
                <Button
                  variant="secondary"
                  className="h-9 rounded-full px-4 text-xs"
                  onClick={handleDiscardDomainEdit}
                >
                  Discard
                </Button>
                <Button
                  variant="primary"
                  disabled={!canSaveDomain}
                  className="h-9 rounded-full px-4 text-xs"
                  onClick={handleSaveDomain}
                >
                  Save
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  className="h-9 rounded-full px-4 text-xs"
                  onClick={() => {
                    setUrlDraft(urlPrefix);
                    setIsEditingUrl(true);
                  }}
                >
                  Edit URL
                </Button>
                <Button
                  variant="secondary"
                  className="h-9 rounded-full px-4 text-xs"
                  onClick={handleAddCustomDomain}
                >
                  Add Custom Domain
                </Button>
              </>
            )}
          </div>

          {customDomains.length > 0 && (
            <div className="mt-4 space-y-2.5">
              {allDomains.map((domain) => {
                const checked = domain === primaryDomain;
                const isSecondaryDisabled =
                  primaryIsCustomDomain &&
                  domain.endsWith(".n0.app") &&
                  !checked;

                return (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => requestSetPrimaryDomain(domain)}
                    className={cn(
                      "w-full rounded-[10px] border border-[#D8DEE8] bg-[#F4F6FB] px-3 py-2 flex items-center gap-3 text-left transition-colors",
                      isSecondaryDisabled && "opacity-60 cursor-not-allowed",
                    )}
                    aria-disabled={isSecondaryDisabled}
                  >
                    <span
                      className={cn(
                        "w-5 h-5 rounded-full border flex items-center justify-center",
                        checked ? "border-[#192028]" : "border-[#C1CAD5]",
                      )}
                    >
                      {checked && (
                        <span className="w-2.5 h-2.5 rounded-full bg-[#192028]" />
                      )}
                    </span>
                    <span className="flex-1 text-sm text-[var(--n0-text-primary)] truncate">
                      {domain}
                    </span>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleCopy(domain);
                      }}
                      className="h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-white/80 transition-colors flex-shrink-0"
                      aria-label={`Copy ${domain}`}
                    >
                      {copySuccess && checked ? (
                        <Check className="w-5 h-5 text-[#0E9F6E]" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </button>
                  </button>
                );
              })}
              <div className="flex justify-end">
                <Button
                  variant="secondary"
                  className="h-8 rounded-full px-4 text-xs"
                >
                  Domains
                </Button>
              </div>
            </div>
          )}

          <div className="my-5 h-px bg-[#E3E8EF]" />

          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[var(--n0-text-primary)]">
              Visibility of Project
            </h4>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 min-w-[160px] rounded-[10px] border border-[#D8DEE8] bg-white px-3 flex items-center justify-between gap-3 text-sm text-[var(--n0-text-primary)]"
                >
                  {VISIBILITY_LABELS[visibility]}
                  <ChevronDown className="w-4 h-4 text-[var(--n0-text-primary)]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-[180px] text-sm z-[1300]"
              >
                <DropdownMenuItem onSelect={() => setVisibility("only-me")}>
                  Only Me
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setVisibility("anyone")}>
                  Anyone
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setVisibility("workspace")}>
                  Workspace
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="my-5 h-px bg-[#E3E8EF]" />

          <button
            type="button"
            onClick={() => setView("website-info")}
            className="w-full flex items-center justify-between gap-4 text-left"
          >
            <div>
              <h4 className="text-sm font-semibold text-[var(--n0-text-primary)]">
                Website Info
              </h4>
              <p className="mt-0.5 text-xs text-[#8D949B]">
                Update your Website Favicon and Metadata for better SEO
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--n0-text-strong)]" />
          </button>

          <div className="mt-5 flex items-center gap-2.5">
            <Button
              variant="secondary"
              className="h-10 flex-1 rounded-full text-sm"
            >
              Security Review
            </Button>
            <Button
              variant="primary"
              className="h-10 flex-1 rounded-full text-sm"
              onClick={handlePublish}
              loading={isPublishing}
            >
              {isPublishing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Publish
                </>
              ) : (
                "Publish"
              )}
            </Button>
          </div>
        </div>
      ) : (
        <div className="px-6 pb-6">
          <div className="flex pt-4 items-center gap-3">
            <button
              type="button"
              onClick={() => setView("publish")}
              className="h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
              aria-label="Back"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <Globe className="w-4 h-4 text-[var(--n0-text-primary)]" />
            <h3 className="text-base  font-semibold text-[var(--n0-text-primary)]">
              Website Info
            </h3>
          </div>

          {forceShowUnsavedWarning && websiteInfoDirty && (
            <div className="mt-4 rounded-[10px] border border-[#D4B106] bg-[#FFFCEE] px-3 py-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[#8F7500] text-xs">
                <CircleAlert className="w-4 h-4" />
                <span>You have unsaved changes.</span>
              </div>
              <button
                type="button"
                onClick={() => setWebsiteInfo(savedWebsiteInfo)}
              >
                <X className="w-3 h-3 text-[#8F7500]" />
              </button>
            </div>
          )}

          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-[var(--n0-text-primary)]">
                    Label & Fav Icon
                  </h4>
                  <CircleAlert className="w-4 h-4 text-[var(--n0-text-primary)]" />
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3C6FC8]"
                  onClick={() => {
                    setAiContext("favicon");
                    setAiModalOpen(true);
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Generate</span>
                </button>
              </div>
              <div className="rounded-[12px] bg-[#EDEFF8] pt-3 px-2">
                <div className="rounded-t-[10px] bg-white px-3 py-2.5 flex items-center gap-3 group relative">
                  <div className="relative h-8 w-8 rounded-[8px] border border-[#D8DEE8] bg-[var(--n0-bg-soft)] flex items-center justify-center overflow-hidden">
                    <Image
                      src={assetPath("/assets/YottaLogo.svg")}
                      width={28}
                      height={18}
                      alt="Logo"
                      className="h-4 w-auto"
                    />
                    <button
                      type="button"
                      onClick={() => faviconInputRef.current?.click()}
                      className="absolute inset-0 flex items-center justify-center bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity"
                      aria-label="Upload favicon"
                    >
                      <Upload className="w-4 h-4 text-[var(--n0-text-primary)]" />
                    </button>
                    <input
                      ref={faviconInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFaviconChange}
                    />
                  </div>
                  <input
                    value={websiteInfo.label}
                    onChange={(event) =>
                      setWebsiteInfo((prev) => ({
                        ...prev,
                        label: event.target.value,
                      }))
                    }
                    className="flex-1 bg-transparent text-sm text-[var(--n0-text-primary)] outline-none"
                    placeholder="NO New Project"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-[var(--n0-text-primary)]">
                    Description
                  </h4>
                  <CircleAlert className="w-4 h-4 text-[var(--n0-text-primary)]" />
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3C6FC8]"
                  onClick={() => {
                    setAiContext("description");
                    setAiModalOpen(true);
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Generate</span>
                </button>
              </div>
              <textarea
                value={websiteInfo.description}
                onChange={(event) =>
                  setWebsiteInfo((prev) => ({
                    ...prev,
                    description: event.target.value,
                  }))
                }
                rows={3}
                className="w-full rounded-[12px] border border-[#D8DEE8] bg-white px-3 py-2 text-sm text-[var(--n0-text-primary)] outline-none placeholder:text-[#8D949B]"
                placeholder="Give a brief note.."
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold text-[var(--n0-text-primary)]">
                    Share Image
                  </h4>
                  <CircleAlert className="w-4 h-4 text-[var(--n0-text-primary)]" />
                </div>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3C6FC8]"
                  onClick={() => {
                    setAiContext("share-image");
                    setAiModalOpen(true);
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Generate</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => shareImageInputRef.current?.click()}
                className="group w-full rounded-[12px] border border-[#E2E8F0] bg-[#F4F6FB] min-h-[140px] px-3 py-4 text-left"
              >
                {websiteInfo.shareImagePreview ? (
                  <div className="relative w-full min-h-[140px] rounded-[10px] bg-white overflow-hidden">
                    <Image
                      src={websiteInfo.shareImagePreview}
                      alt="Share preview"
                      fill
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="h-full grid place-items-center text-center">
                    <div>
                      <Upload className="w-5 h-5 mx-auto text-[var(--n0-text-secondary)] group-hover:text-[var(--n0-text-primary)]" />
                      <p className="mt-2 text-sm font-medium text-[var(--n0-text-primary)]">
                        Click to Upload
                      </p>
                      <p className="mt-1 text-xs text-[#8D949B]">
                        By default a screenshot of the app is used.
                      </p>
                    </div>
                  </div>
                )}
                <input
                  ref={shareImageInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleShareImageChange}
                />
              </button>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2.5">
            <Button
              variant="secondary"
              className="h-10 flex-1 rounded-full text-sm"
              onClick={() => {
                setWebsiteInfo(savedWebsiteInfo);
                onClearUnsavedWarning?.();
              }}
            >
              {websiteInfoDirty ? "Advance" : "Discard"}
            </Button>
            <Button
              variant="primary"
              className="h-10 flex-1 rounded-full text-sm"
              disabled={!websiteInfoDirty}
              onClick={() => {
                setSavedWebsiteInfo(websiteInfo);
                onClearUnsavedWarning?.();
              }}
            >
              Update
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={showDomainSwitchDialog}
        onOpenChange={(open) => !open && setPendingPrimaryDomain(null)}
      >
        <DialogContent
          className={cn(
            "w-[92vw] max-w-[520px] rounded-2xl border border-[#E3E8EF] bg-white p-0 shadow-2xl",
            isMobile && "max-w-[92vw]",
          )}
          overlayClassName="backdrop-blur-[2px] bg-black/30"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">Change Project URL</DialogTitle>
          <div className="px-5 py-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-semibold text-[var(--n0-text-primary)]">
                Change Project URL
              </h4>
              <button
                type="button"
                onClick={() => setPendingPrimaryDomain(null)}
                className="h-7 w-7 rounded-full grid place-items-center hover:bg-[var(--n0-bg-hover)]"
              >
                <X className="w-4 h-4 text-[var(--n0-text-secondary)]" />
              </button>
            </div>
            <p className="mt-1 text-sm text-[var(--n0-text-primary)]">
              Are you sure you want to Change Projec URL
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <p className="text-xs text-[var(--n0-text-primary)] mb-1">From</p>
                <div className="h-10 rounded-[10px] border border-[#D8DEE8] bg-[#F4F6FB] px-3 flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[var(--n0-text-secondary)]" />
                  <span className="text-sm text-[var(--n0-text-primary)] truncate">
                    {primaryDomain}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-xs text-[var(--n0-text-primary)] mb-1">To</p>
                <div className="h-10 rounded-[10px] border border-[#D8DEE8] bg-[#F4F6FB] px-3 flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[var(--n0-text-secondary)]" />
                  <span className="text-sm text-[var(--n0-text-primary)] truncate">
                    {pendingPrimaryDomain}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2.5">
              <Button
                variant="secondary"
                className="h-9 rounded-full px-4 text-sm"
                onClick={() => setPendingPrimaryDomain(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                className="h-9 rounded-full px-4 text-sm"
                onClick={handleConfirmPrimaryDomain}
              >
                Confirm
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function PublishFlow({
  open,
  onOpenChange,
  projectName,
  isMobile,
}: PublishFlowProps) {
  const [hasUnsavedWebsiteInfo, setHasUnsavedWebsiteInfo] = useState(false);
  const [forceUnsavedWarning, setForceUnsavedWarning] = useState(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && hasUnsavedWebsiteInfo) {
      // Keep the popup open and surface the warning inside Website Info
      setForceUnsavedWarning(true);
      return;
    }
    setForceUnsavedWarning(false);
    onOpenChange(nextOpen);
  };

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={handleOpenChange}>
        <DrawerContent className="max-h-[94vh] bg-white rounded-t-[28px] border-[#E3E8EF] overflow-hidden">
          <div className="overflow-y-auto max-h-[94vh] pb-4">
            <div className="px-6 pt-3 pb-4 flex items-center justify-between border-b border-[#E3E8EF]">
              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="h-9 w-9 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-[36px] leading-10 font-semibold text-[var(--n0-text-primary)]">
                Publish
              </h2>
              <div className="w-9" />
            </div>
            <PublishBody
              projectName={projectName}
              isMobile
              onClose={() => handleOpenChange(false)}
              onWebsiteInfoDirtyChange={setHasUnsavedWebsiteInfo}
              forceShowUnsavedWarning={forceUnsavedWarning}
              onClearUnsavedWarning={() => setForceUnsavedWarning(false)}
            />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent"
        disableAnimation
        className="z-[1200] w-[420px] max-w-[420px] rounded-2xl border border-[#E3E8EF] bg-white p-0 right-6 top-[76px] left-auto translate-x-0 translate-y-0 shadow-xl"
      >
        <DialogTitle className="sr-only">Publish flow</DialogTitle>
        <div className="max-h-[82vh] overflow-y-auto pb-3">
          <PublishBody
            projectName={projectName}
            isMobile={false}
            onClose={() => handleOpenChange(false)}
            onWebsiteInfoDirtyChange={setHasUnsavedWebsiteInfo}
            forceShowUnsavedWarning={forceUnsavedWarning}
            onClearUnsavedWarning={() => setForceUnsavedWarning(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

