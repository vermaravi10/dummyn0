"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useWorkspaceStore } from "@/stores/workspace.store";

type PublishView = "publish" | "success";

interface PublishFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectName: string;
  isMobile: boolean;
}

const HARDCODED_URL = "publish-alpha.n0.dev";

function PublishBody({
  onClose,
}: {
  onClose: () => void;
}) {
  const projectId = usePlaygroundStore((s) => s.projectId);
  const persistedPublishedUrl = usePlaygroundStore((s) => s.publishedUrl);
  const setPersistedPublishedUrl = usePlaygroundStore((s) => s.setPublishedUrl);
  const currentWorkspaceId = useWorkspaceStore((s) => s.currentWorkspaceId);
  const [view, setView] = useState<PublishView>("publish");
  const [copySuccess, setCopySuccess] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishUrl, setPublishUrl] = useState<string>(persistedPublishedUrl ?? "");

  // Edit subdomain flow (<subdomain>-alpha.n0.dev)
  const DOMAIN_SUFFIX = "-alpha.n0.dev";
  const [isEditUrlEnabled, setIsEditUrlEnabled] = useState(false);
  const hydratedSubdomain = useMemo(() => {
    if (!persistedPublishedUrl) return "";
    const normalized = persistedPublishedUrl
      .trim()
      .replace(/^https?:\/\//i, "")
      .split(/[/?#]/)[0]
      .toLowerCase();
    if (!normalized.endsWith(DOMAIN_SUFFIX)) return "";
    return normalized.slice(0, -DOMAIN_SUFFIX.length);
  }, [persistedPublishedUrl]);
  const [subdomainDraft, setSubdomainDraft] = useState(hydratedSubdomain);
  const [savedDomain, setSavedDomain] = useState<string>("");
  const [projectSlug, setProjectSlug] = useState<string>("");

  useEffect(() => {
    if (!currentWorkspaceId || !projectId) return;
    let isActive = true;
    const loadProjectSlug = async () => {
      try {
        const result = await api.projectHistory.getUserProjects(currentWorkspaceId);
        if (!isActive || !result.ok) return;
        const normalizeId = (value: string) => value.replace(/^prj_/i, "");
        const normalizedProjectId = normalizeId(projectId);
        const matchedProject = result.data.find(
          (entry) =>
            entry.id === projectId ||
            entry.id === normalizedProjectId ||
            normalizeId(entry.id) === normalizedProjectId,
        );
        const slugValue = matchedProject?.slug?.trim() ?? "";
        if (!slugValue) return;
        setProjectSlug(slugValue);
        if (!persistedPublishedUrl && !hydratedSubdomain && !subdomainDraft) {
          setSubdomainDraft(slugValue);
        }
      } catch {
        // no-op
      }
    };
    void loadProjectSlug();
    return () => {
      isActive = false;
    };
  }, [
    currentWorkspaceId,
    projectId,
    persistedPublishedUrl,
    hydratedSubdomain,
    subdomainDraft,
  ]);

  const normalizeSubdomain = (raw: string): string => {
    let t = raw.trim().toLowerCase();
    if (!t) return "";

    // Allow pasting full URLs, but only extract the host.
    t = t.replace(/^https?:\/\//i, "");
    t = t.split(/[/?#]/)[0];

    // Strip known publish suffixes if user included them.
    if (t.endsWith(DOMAIN_SUFFIX)) {
      t = t.slice(0, -DOMAIN_SUFFIX.length);
    } else if (t.endsWith(".n0.dev")) {
      t = t.slice(0, -".n0.dev".length);
    }

    t = t.replace(/^\.+/, "").replace(/\.+$/, "");
    t = t.replace(/[^a-z0-9.-]/g, "");
    t = t.replace(/\.{2,}/g, ".");

    if (!t) return "";
    const labels = t.split(".");
    const isValidLabel = (label: string) => {
      if (!label || label.length > 63) return false;
      return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label);
    };
    if (labels.some((l) => !isValidLabel(l))) return "";
    return t;
  };

  const draftNormalizedSubdomain = normalizeSubdomain(subdomainDraft);
  const draftDomainPreview = draftNormalizedSubdomain
    ? `${draftNormalizedSubdomain}${DOMAIN_SUFFIX}`
    : "";
  const persistedHost = (persistedPublishedUrl || "")
    .trim()
    .replace(/^https?:\/\//i, "")
    .split(/[/?#]/)[0]
    .toLowerCase();
  const persistedSubdomain = persistedHost.endsWith(DOMAIN_SUFFIX)
    ? persistedHost.slice(0, -DOMAIN_SUFFIX.length)
    : persistedHost.endsWith(".n0.dev")
      ? persistedHost.slice(0, -".n0.dev".length)
      : "";
  const hasPublishedApp = Boolean(persistedPublishedUrl);
  const hasChangedSubdomain =
    Boolean(draftNormalizedSubdomain) &&
    draftNormalizedSubdomain !== persistedSubdomain;
  const shouldShowFooterActions =
    !hasPublishedApp || (isEditUrlEnabled && hasChangedSubdomain);
  const fallbackDomain = useMemo(() => {
    const defaultFromSlug = projectSlug ? `${projectSlug}${DOMAIN_SUFFIX}` : "";
    const raw = persistedPublishedUrl || publishUrl || defaultFromSlug || HARDCODED_URL;
    return raw
      .trim()
      .replace(/^https?:\/\//i, "")
      .split(/[/?#]/)[0];
  }, [persistedPublishedUrl, publishUrl, projectSlug]);

  const handleCopy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopySuccess(true);
      window.setTimeout(() => setCopySuccess(false), 4000);
    } catch {
      // ignore
    }
  };

  const handlePublish = async () => {
    if (!projectId) {
      setPublishError("No project selected.");
      return;
    }
    setIsPublishing(true);
    setPublishError(null);
    // If the user typed a valid subdomain but hasn't hit Save yet,
    // require Save so we only send domains that were explicitly saved.
    if (isEditUrlEnabled && !savedDomain && draftDomainPreview) {
      setIsPublishing(false);
      setPublishError("Click Save to apply your custom URL.");
      return;
    }

    const domainToSend =
      isEditUrlEnabled && savedDomain ? savedDomain : fallbackDomain;

    const result = await api.projects.publishProject(projectId, {
      domain: domainToSend,
    });
    setIsPublishing(false);
    if (!result.ok) {
      const errorMessages: string[] = [];
      const errorRecord = (result.error ?? {}) as {
        message?: string;
        errors?: unknown;
      };
      if (typeof errorRecord.message === "string") {
        errorMessages.push(errorRecord.message);
      }
      const nestedErrors = errorRecord.errors;
      if (Array.isArray(nestedErrors)) {
        for (const entry of nestedErrors) {
          if (typeof entry === "string") {
            errorMessages.push(entry);
            continue;
          }
          if (
            entry &&
            typeof entry === "object" &&
            "message" in entry &&
            typeof (entry as { message?: unknown }).message === "string"
          ) {
            errorMessages.push((entry as { message: string }).message);
          }
        }
      } else if (typeof nestedErrors === "string") {
        errorMessages.push(nestedErrors);
      }
      const hasDuplicateDomainError = errorMessages.some((message) =>
        message.includes("Project domain already exists"),
      );
      setPublishError(
        hasDuplicateDomainError
          ? "Sub domain already taken"
          : result.error?.message ?? "Publish failed. Please try again.",
      );
      return;
    }
    const resolvedDomain =
      result.data.domain?.trim() ||
      result.data.publishUrl?.trim() ||
      domainToSend;
    setPublishUrl(resolvedDomain);
    setPersistedPublishedUrl(resolvedDomain);
    setView("success");
  };

  if (view === "success") {
    return (
      <div className="px-4 pt-6 pb-5 flex flex-col items-center text-center gap-4">
        {/* Success halo */}
        <div className="w-16 h-16 rounded-full bg-[#D4EDDA] flex items-center justify-center">
          <div className="w-11 h-11 rounded-full bg-[#2B6E3A] flex items-center justify-center">
            <Check className="w-6 h-6 text-white" strokeWidth={2.5} />
          </div>
        </div>

        <div>
          <h3 className="text-base font-bold text-[var(--n0-text-primary)]">
            Your app is live!
          </h3>
          <p className="mt-0.5 text-xs text-[#8D949B]">
            Successfully published to the internet
          </p>
        </div>

        {/* URL row */}
        <div className="w-full rounded-[8px] border border-[#D8DEE8] bg-[#F4F6FB] px-3 py-2 flex items-center justify-between">
          <span className="text-xs text-[var(--n0-text-primary)] truncate">
            {publishUrl || fallbackDomain}
          </span>
          <button
            type="button"
            onClick={() => handleCopy(publishUrl || fallbackDomain)}
            className="ml-2 h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-white/80 transition-colors flex-shrink-0"
            aria-label="Copy URL"
          >
            {copySuccess ? (
              <Check className="w-4 h-4 text-[#0E9F6E]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>

        <Button
          variant="primary"
          className="w-full h-9 rounded-full text-xs flex items-center justify-center gap-1.5"
          onClick={() =>
            window.open(
              `https://${(publishUrl || fallbackDomain).replace(/^https?:\/\//i, "")}`,
              "_blank",
            )
          }
        >
          View app
          <ExternalLink className="w-3.5 h-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div className="px-4 pt-3 pb-4">
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-[var(--n0-text-primary)]">
          {persistedPublishedUrl ? "Published your App" : "Publish your App"}
        </h3>
        <div className="flex items-center gap-1 text-[var(--n0-text-primary)]">
          <span className="text-xs font-semibold">URL</span>
          <CircleAlert className="w-3.5 h-3.5 text-[var(--n0-text-primary)]" />
        </div>
        <p className="text-[11px] leading-snug text-[#8D949B]">
          Enter your URL, or leave empty to auto-generate.
        </p>
      </div>

      {/* URL display */}
      {!isEditUrlEnabled ? (
        <div className="mt-2 rounded-[8px] border border-[#D8DEE8] bg-[#F4F6FB] px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-[var(--n0-text-primary)] truncate">
            {persistedPublishedUrl || fallbackDomain}
          </span>
          <button
            type="button"
            onClick={() => handleCopy(persistedPublishedUrl || fallbackDomain)}
            className="ml-3 h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-white/80 transition-colors flex-shrink-0"
            aria-label="Copy URL"
          >
            {copySuccess ? (
              <Check className="w-4 h-4 text-[#0E9F6E]" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      ) : (
        <div className="mt-2 rounded-[8px] border border-[#D8DEE8] bg-[#F4F6FB] px-2.5 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <Input
              value={subdomainDraft}
              onChange={(e) => {
                setSubdomainDraft(e.target.value);
                setSavedDomain("");
                setPublishError(null);
              }}
              placeholder="test.subdomain"
              className="h-7 border-0 bg-transparent text-sm font-medium text-[var(--n0-text-primary)] px-0 py-0 min-w-0 flex-1"
              aria-label="Subdomain"
            />
            <span className="text-sm font-medium text-[var(--n0-text-primary)] shrink-0">
              {DOMAIN_SUFFIX}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => savedDomain && handleCopy(savedDomain)}
              disabled={!savedDomain}
              className="h-7 w-7 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-white/80 transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Copy custom domain"
            >
              {copySuccess ? (
                <Check className="w-4 h-4 text-[#0E9F6E]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
            <Button
              variant="secondary"
              className="h-7 rounded-full text-xs px-3"
              onClick={() => {
                const normalized = normalizeSubdomain(subdomainDraft);
                if (!normalized) {
                  setPublishError("Enter a valid subdomain (e.g. xyz.asd).");
                  return;
                }
                setSavedDomain(`${normalized}${DOMAIN_SUFFIX}`);
                setPublishError(null);
              }}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      {/* URL actions */}
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        <button
          type="button"
          onClick={() => {
            setIsEditUrlEnabled(true);
            setSavedDomain("");
            setPublishError(null);
          }}
          className={cn(
            "h-8 rounded-full px-3 text-[11px] border border-[#D8DEE8] bg-white flex items-center gap-1.5",
            isEditUrlEnabled
              ? "text-[var(--n0-text-primary)]"
              : "text-[var(--n0-text-secondary)]",
          )}
        >
          {isEditUrlEnabled ? "Editing URL" : "Edit URL"}
          {savedDomain ? <Check className="w-3 h-3 text-[#0E9F6E]" /> : null}
        </button>

        <div className="relative group">
          <button
            type="button"
            disabled
            className="h-8 rounded-full px-3 text-[11px] border border-[#D8DEE8] bg-white text-[var(--n0-text-muted)] opacity-60 cursor-not-allowed flex items-center gap-1.5"
          >
            Add Custom Domain
            <Lock className="w-3 h-3" />
          </button>
          {/* Pro tooltip */}
          <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:flex items-center gap-1 whitespace-nowrap rounded-md bg-[#192028] px-2 py-1 text-[10px] font-medium text-white shadow-md z-50">
            <Lock className="w-2.5 h-2.5" />
            Available on Pro
            <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#192028]" />
          </div>
        </div>
      </div>

      {publishError && (
        <p className="mt-2 text-[11px] text-[var(--n0-text-danger)]">
          {publishError}
        </p>
      )}

      {shouldShowFooterActions ? (
        <div className="mt-3 flex items-center gap-2">
          <Button
            variant="secondary"
            className="h-9 flex-1 rounded-full text-xs"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            className="h-9 flex-1 rounded-full text-xs"
            onClick={handlePublish}
            loading={isPublishing}
            disabled={isPublishing}
          >
            {isPublishing ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Publishing…
              </span>
            ) : hasPublishedApp ? (
              "Update"
            ) : (
              "Publish"
            )}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function PublishFlow({
  open,
  onOpenChange,
  isMobile,
}: PublishFlowProps) {
  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[94vh] bg-white rounded-t-[28px] border-[#E3E8EF] overflow-hidden">
          <div className="overflow-y-auto max-h-[94vh] pb-4">
            <div className="px-4 pt-3 pb-3 flex items-center justify-between border-b border-[#E3E8EF]">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-9 w-9 rounded-full grid place-items-center text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                aria-label="Close"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold text-[var(--n0-text-primary)]">
                Publish
              </h2>
              <div className="w-9" />
            </div>
            <PublishBody onClose={() => onOpenChange(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="bg-transparent"
        disableAnimation
        className="z-[1200] !w-[min(360px,calc(100vw-2rem))] !max-w-[360px] !gap-0 !p-0 rounded-xl border border-[#E3E8EF] bg-white right-4 top-[72px] left-auto translate-x-0 translate-y-0 shadow-lg"
      >
        <DialogTitle className="sr-only">Publish flow</DialogTitle>
        <div className="max-h-[min(70vh,500px)] overflow-y-auto">
          <PublishBody onClose={() => onOpenChange(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
