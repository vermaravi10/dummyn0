"use client";

import { useRef, useState } from "react";
import { ConnectExistingDomainFlow } from "./ConnectExistingDomainFlow";
import { AICustomizeModal } from "./AICustomizeModal";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe2,
  Link,
  Link2,
  MoreVertical,
  ShoppingCart,
  Sparkles,
  Unplug,
  Upload,
} from "lucide-react";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";

const CONTROL_COL = "min-w-0 md:w-[280px] md:min-w-[240px]";

/** z-index so dropdowns render above the settings modal */
const DROPDOWN_CONTENT_CLASS = "z-[1300]";

export type ProjectVisibilityValue = "Only Me" | "Workspace" | "Anyone";
export type AllowDenyValue = "Allow" | "Don't Allow";

const DUMMY_FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'%3E%3Crect fill='%23E3ECF5' width='48' height='48' rx='8'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%236A6E72' font-size='14'%3EFav%3C/text%3E%3C/svg%3E";
const DUMMY_SHARE_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='280' height='160' viewBox='0 0 280 160'%3E%3Crect fill='%23F4F6FB' width='280' height='160' rx='8'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%236A6E72' font-size='14'%3EShare image%3C/text%3E%3C/svg%3E";

export function DomainsDetails() {
  const [projectVisibility, setProjectVisibility] =
    useState<ProjectVisibilityValue>("Only Me");
  const [shareSourceCode, setShareSourceCode] =
    useState<AllowDenyValue>("Allow");
  const [showBranding, setShowBranding] = useState<AllowDenyValue>("Allow");

  const [favIconPreview, setFavIconPreview] = useState<string | null>(
    DUMMY_FAVICON,
  );
  const [shareImagePreview, setShareImagePreview] = useState<string | null>(
    DUMMY_SHARE_IMAGE,
  );
  const [titleText, setTitleText] = useState("My Project");
  const [description, setDescription] = useState(
    "A brief description of the project for link previews and social sharing.",
  );

  const favIconInputRef = useRef<HTMLInputElement>(null);
  const shareImageInputRef = useRef<HTMLInputElement>(null);

  const handleFavIconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFavIconPreview(url);
  };

  const handleShareImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setShareImagePreview(url);
  };

  const descriptionCount = description.length;
  const descriptionMax = 100;

  const [connectDomainOpen, setConnectDomainOpen] = useState(false);
   const [aiModalOpen, setAiModalOpen] = useState(false);
   const [aiContext, setAiContext] = useState<
     "favicon" | "title" | "description" | "share-image"
   >("favicon");
  const { copiedKey, copyToClipboard } = useCopyFeedback();
  const projectUrl = "text_project-url.n0.app";

  return (
    <div className="h-full overflow-auto">
      <AICustomizeModal
        open={aiModalOpen}
        onOpenChange={setAiModalOpen}
        context={aiContext}
      />
      <ConnectExistingDomainFlow
        open={connectDomainOpen}
        onOpenChange={setConnectDomainOpen}
      />
      <div className="w-full px-4 py-5 sm:px-6 space-y-6">
        <h1 className="text-xl font-semibold text-[var(--n0-text-primary)]">Domains</h1>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-[var(--n0-text-primary)]">
            Project URL
          </span>
          <span className="rounded-full bg-[#DDF8E8] px-2 py-0.5 text-xs font-medium text-[var(--n0-text-success)]">
            Live
          </span>
        </div>
        {/* Project URL */}

        <div className="flex flex-col gap-3">
          <div className="flex flex-1 min-w-[200px] justify-between items-center gap-2 rounded-lg border border-[var(--n0-border-primary)]  px-3 py-2.5 text-sm text-[var(--n0-text-primary)]">
            <div className="flex items-center gap-2">
              {" "}
              <Link className="w-4 h-4 shrink-0 text-[var(--n0-text-secondary)]" />
              <span className="truncate">{projectUrl}</span>
              <button
                type="button"
                onClick={() => copyToClipboard(projectUrl, "project-url")}
                className="h-10 w-10 shrink-0 rounded-lg flex items-center justify-center text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                aria-label="Copy URL"
              >
                {copiedKey === "project-url" ? (
                  <Check className="w-4 h-4 text-[var(--n0-text-success)]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
            <div className="flex items-center">
              <span className="rounded-full bg-[#DDF8E8] px-3 py-1.5 text-xs font-medium text-[var(--n0-text-success)]">
                Connected
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-10 w-10 shrink-0 rounded-lg   bg-white flex items-center justify-center text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                    aria-label="Options"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className={`w-[180px] ${DROPDOWN_CONTENT_CLASS}`}
                >
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Disconnect</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>{" "}
          </div>
        </div>

        {/* Connected Domains */}

        <h2 className="text-sm font-medium text-[var(--n0-text-primary)]">
          Connected Domains
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            className="relative flex items-start gap-3 rounded-xl border border-[var(--n0-border-primary)]  p-4 text-left hover:border-[#C8D6F2] hover:bg-[#F4F6FB] transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--n0-border-primary)] bg-white">
              <ShoppingCart className="w-5 h-5 text-[var(--n0-text-strong)]" />
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                Buy a New Domain
              </p>
              <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                Find and purchase the perfect web address for your site.
              </p>
            </div>
            <ExternalLink className="absolute top-3 right-3 w-4 h-4 shrink-0 text-[var(--n0-text-secondary)]" />
          </button>
          <button
            type="button"
            onClick={() => setConnectDomainOpen(true)}
            className="relative flex items-start gap-3 rounded-xl border border-[var(--n0-border-primary)]  p-4 text-left hover:border-[#C8D6F2] hover:bg-[#F4F6FB] transition-colors"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--n0-border-primary)] bg-white">
              <Unplug className="w-5 h-5 text-[var(--n0-text-strong)]" />
            </div>
            <div className="min-w-0 flex-1 pr-6">
              <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                Connect Existing Domain
              </p>
              <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
                Connect your domain to the project and launch it online.
              </p>
            </div>
            <ExternalLink className="absolute top-3 right-3 w-4 h-4 shrink-0 text-[var(--n0-text-secondary)]" />
          </button>
        </div>

        <div className="my-6 h-px bg-[#E3ECF5]" role="separator" />

        {/* Website Fav Icon & Tab Title â€” two columns: label+desc left, Generate+control right */}

        <div>
          <h2 className="text-sm font-medium text-[var(--n0-text-primary)]">
            Website Fav Icon & Tab Title
          </h2>
        </div>

        {/* Fav Icon */}
        <div className="grid grid-cols-1 gap-y-2 md:grid-cols-[1fr_minmax(240px,280px)] md:gap-x-6 md:items-start">
          <div className="space-y-1 ">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--n0-text-primary)]">
                Fav Icon
              </span>
              <button
                type="button"
                onClick={() => {
                  setAiContext("favicon");
                  setAiModalOpen(true);
                }}
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#3C6FC8]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <p className="text-xs text-[var(--n0-text-secondary)]">
              This will be visible at your browser tab.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 md:items-end">
            <input
              ref={favIconInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFavIconChange}
            />
            <button
              type="button"
              onClick={() => favIconInputRef.current?.click()}
              className="group relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[#D8DEE8] bg-[#F4F6FB] text-[var(--n0-text-secondary)] hover:border-[#C8D6F2] hover:bg-[#EDEFF8]"
              aria-label="Upload favicon"
            >
              {favIconPreview ? (
                <>
                  <img
                    src={favIconPreview}
                    alt="Fav icon"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                    <Upload className="w-5 h-5 text-white" />
                  </span>
                </>
              ) : (
                <Upload className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Title Text */}
        <div className="grid grid-cols-1 gap-y-2 md:grid-cols-[1fr_minmax(240px,280px)] md:gap-x-6 md:items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--n0-text-primary)]">
                Title Text
              </span>
              <button
                type="button"
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#3C6FC8]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <p className="text-xs text-[var(--n0-text-secondary)]">
              This will be the label for your browser tab and Open graph.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 md:items-end">
            <Input
              value={titleText}
              onChange={(e) => setTitleText(e.target.value)}
              placeholder="Enter your Placeholder.."
              className={`h-10 rounded-lg border border-[var(--n0-border-primary)] text-sm ${CONTROL_COL}`}
            />
          </div>
        </div>

        {/* Description */}
        <div className="grid grid-cols-1 gap-y-2 md:grid-cols-[1fr_minmax(240px,280px)] md:gap-x-6 md:items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--n0-text-primary)]">
                Description
              </span>
              <button
                type="button"
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#3C6FC8]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <p className="text-xs text-[var(--n0-text-secondary)]">
              It will be visible in the OG description whenever you share
              project link in a chat.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 md:items-end">
            <div className={`relative ${CONTROL_COL}`}>
              <Textarea
                rows={5}
                value={description}
                onChange={(e) =>
                  setDescription(e.target.value.slice(0, descriptionMax))
                }
                placeholder="Type a description"
                className="w-full rounded-lg border border-[var(--n0-border-primary)] text-sm resize-none pr-12"
              />
              <span className="absolute bottom-2 right-3 text-xs text-[var(--n0-text-muted)]">
                {String(descriptionCount).padStart(2, "0")}/{descriptionMax}
              </span>
            </div>
          </div>
        </div>

        {/* Share Image */}
        <div className="grid grid-cols-1 gap-y-2 md:grid-cols-[1fr_minmax(240px,280px)] md:gap-x-6 md:items-start">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[var(--n0-text-primary)]">
                Share Image
              </span>
              <button
                type="button"
                className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-[#3C6FC8]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <p className="text-xs text-[var(--n0-text-secondary)]">
              The OG thumbnail which will be displayed whenever project link is
              shared in chat.
            </p>
          </div>
          <div className="flex flex-col items-stretch gap-2 md:items-end">
            <input
              ref={shareImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleShareImageChange}
            />
            <button
              type="button"
              onClick={() => shareImageInputRef.current?.click()}
              className={`group relative flex h-28 w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-lg border border-dashed border-[#D8DEE8] bg-[#F4F6FB] text-center hover:border-[#C8D6F2] hover:bg-[#EDEFF8] transition-colors ${CONTROL_COL}`}
            >
              {shareImagePreview ? (
                <>
                  <img
                    src={shareImagePreview}
                    alt="Share"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                    <Upload className="w-6 h-6 text-white" />
                    <span className="text-xs font-medium text-white">
                      Click to Upload
                    </span>
                    <span className="text-[10px] text-white/90">
                      By default a screenshot of the app is used.
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-[var(--n0-text-secondary)]" />
                  <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                    Click to Upload
                  </p>
                  <p className="text-xs text-[var(--n0-text-secondary)]">
                    By default a screenshot of the app is used.
                  </p>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Keywords (tags) */}

        <h2 className="text-sm font-medium text-[var(--n0-text-primary)]">Keywords (tags)</h2>
        <Input
          placeholder="Enter Keywords separated by comma"
          className="h-10 w-full  rounded-lg border border-[var(--n0-border-primary)]  text-sm"
        />

        {/* Project Visibility */}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--n0-text-primary)]">
              Project Visibility
            </p>
            <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
              Maintain confidentiality around your project to prevent
              unauthorized modifications.
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-10 min-w-[140px] shrink-0 items-center justify-between rounded-lg border border-[var(--n0-border-primary)] bg-[#F4F6FB] px-3 text-sm text-[var(--n0-text-primary)]"
              >
                <span>{projectVisibility}</span>
                <ChevronDown className="w-4 h-4 text-[var(--n0-text-secondary)]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={`w-[160px] text-sm ${DROPDOWN_CONTENT_CLASS}`}
            >
              <DropdownMenuItem
                onSelect={() => setProjectVisibility("Only Me")}
              >
                Only Me
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => setProjectVisibility("Workspace")}
              >
                Workspace
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setProjectVisibility("Anyone")}>
                Anyone
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Share Source Code (remixable) */}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--n0-text-primary)]">
              Share Source Code (remixable)
            </p>
            <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
              Others can take your project and create something new from it.
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-10 min-w-[140px] shrink-0 items-center justify-between rounded-lg border border-[var(--n0-border-primary)] bg-[#F4F6FB] px-3 text-sm text-[var(--n0-text-primary)]"
              >
                <span>{shareSourceCode}</span>
                <ChevronDown className="w-4 h-4 text-[var(--n0-text-secondary)]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={`w-[160px] text-sm ${DROPDOWN_CONTENT_CLASS}`}
            >
              <DropdownMenuItem onSelect={() => setShareSourceCode("Allow")}>
                Allow
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => setShareSourceCode("Don't Allow")}
              >
                Don't Allow
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Show Branding*/}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--n0-text-primary)]">Show Branding</p>
            <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">
              Incorporate our branding tag to enhance your website's identity.
            </p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-10 min-w-[140px] shrink-0 items-center justify-between rounded-lg border border-[var(--n0-border-primary)] bg-[#F4F6FB] px-3 text-sm text-[var(--n0-text-primary)]"
              >
                <span>{showBranding}</span>
                <ChevronDown className="w-4 h-4 text-[var(--n0-text-secondary)]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={`w-[160px] text-sm ${DROPDOWN_CONTENT_CLASS}`}
            >
              <DropdownMenuItem onSelect={() => setShowBranding("Allow")}>
                Allow
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setShowBranding("Don't Allow")}>
                Don't Allow
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

