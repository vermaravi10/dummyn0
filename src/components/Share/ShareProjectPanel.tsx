"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notifyKey } from "@/lib/notify";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Info,
  X,
} from "lucide-react";
import { accessPeople, linkAccessOptions, shareLink } from "./mock-data";
import type { InviteChip, LinkAccess, SharePermission } from "./types";
import { PeopleWithAccessPanel } from "./PeopleWithAccessPanel";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const maxInvites = 8;

interface ShareProjectPanelProps {
  onClose?: () => void;
  compact?: boolean;
}

export function ShareProjectPanel({
  onClose,
  compact = false,
}: ShareProjectPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [chips, setChips] = useState<InviteChip[]>([]);
  const [permission, setPermission] = useState<SharePermission>("View");
  const [linkAccess, setLinkAccess] = useState<LinkAccess>("Only Invited");
  const [copySuccess, setCopySuccess] = useState(false);
  const [showPeopleAccess, setShowPeopleAccess] = useState(false);

  const invalidChip = chips.find((chip) => !chip.valid);
  const hasLimitError = chips.length > maxInvites;
  const hasError = Boolean(invalidChip) || hasLimitError;
  const validInviteCount = chips.filter((chip) => chip.valid).length;
  const canInvite = validInviteCount > 0 && !hasError;

  const addEmails = (raw: string) => {
    const parts = raw
      .split(/[,\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);

    if (parts.length === 0) return;

    setChips((prev) => {
      const existing = new Set(prev.map((chip) => chip.email.toLowerCase()));
      const next = [...prev];
      parts.forEach((part) => {
        const lower = part.toLowerCase();
        if (existing.has(lower)) return;
        next.push({ email: part, valid: emailRegex.test(part) });
        existing.add(lower);
      });
      return next;
    });
    setInput("");
    setCopySuccess(false);
  };

  const removeChip = (email: string) => {
    setChips((prev) => prev.filter((chip) => chip.email !== email));
  };

  const handleInvite = () => {
    if (!canInvite) return;
    notifyKey("share.invite.success", { params: { count: validInviteCount } });
    setChips([]);
    setInput("");
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopySuccess(true);
    } catch {
      notifyKey("share.copyLink.failed");
    }
  };

  const helperText = useMemo(() => {
    if (permission === "Admin") return "Admins can manage members and permissions.";
    if (permission === "Edit") {
      return "Editors can edit members and content in this project.";
    }
    return "Members with view access can't modify your project.";
  }, [permission]);

  if (showPeopleAccess) {
    return (
      <PeopleWithAccessPanel
        people={accessPeople}
        onBack={() => setShowPeopleAccess(false)}
        onClose={onClose}
        onCopyLink={handleCopyLink}
        compact={compact}
      />
    );
  }

  return (
    <div
      className={
        compact
          ? "w-full overflow-hidden rounded-2xl border border-[var(--n0-border-primary)] bg-white"
          : "w-full rounded-2xl border border-[var(--n0-border-primary)] bg-white p-4 shadow-[0_18px_38px_rgba(15,23,42,0.14)]"
      }
    >
      <div
        className={
          compact
            ? "flex items-start justify-between gap-3 border-b border-[var(--n0-border-tertiary)] px-4 py-3"
            : "flex items-start justify-between gap-3"
        }
      >
        <div>
          <p className={compact ? "text-lg leading-none font-semibold text-[var(--n0-text-primary)]" : "text-[22px] leading-none font-semibold text-[var(--n0-text-primary)]"}>
            Share Project
          </p>
          <p className={compact ? "mt-1 text-sm text-[var(--n0-text-secondary)]" : "mt-2 text-sm text-[var(--n0-text-secondary)]"}>
            Invite Teammates or Share link with them.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
          aria-label="Close share project"
        >
          <X className={compact ? "h-5 w-5" : "h-5 w-5"} />
        </button>
      </div>

      <div className={compact ? "px-3 py-3" : ""}>
        <div className={compact ? "mt-0 flex items-start gap-2" : "mt-4 flex items-start gap-2"}>
          <div className="flex-1 rounded-xl border border-[var(--n0-border-secondary)] bg-white">
            {/* items-center keeps the permission dropdown vertically
             * centered against the chips/input area regardless of how
             * many chips have wrapped — the chips themselves still stack
             * top-down inside their own scroll container. */}
            <div className="flex items-center gap-2">
              {/* `flex items-center` vertically centers the chips/input
               * row inside the 38px min-height container so the placeholder
               * sits on the optical center line of the input, matching the
               * `View` dropdown to its right. When enough chips wrap to
               * grow past the min-height, the container simply expands
               * (up to 86px) and then scrolls — centering still looks
               * correct because the inner content fills the row. */}
              <div className="flex-1 flex items-center min-h-[38px] max-h-[86px] overflow-y-auto pr-1">
                <div className="flex flex-wrap items-center gap-1.5 w-full">
                  {chips.map((chip) => (
                    <span
                      key={chip.email}
                      className={
                        chip.valid
                          ? "inline-flex items-center gap-1 rounded-full border border-[#D7E2F0] bg-[#EFF5FF] px-2 py-0.5 text-xs text-[#315B8A]"
                          : "inline-flex items-center gap-1 rounded-full border border-[#F3C5C2] bg-[#FEEDEC] px-2 py-0.5 text-xs text-[#B42318]"
                      }
                    >
                      {chip.email}
                      <button
                        type="button"
                        onClick={() => removeChip(chip.email)}
                        className="hover:opacity-70"
                        aria-label={`Remove ${chip.email}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addEmails(input);
                      } else if (e.key === "Backspace" && !input && chips.length > 0) {
                        setChips((prev) => prev.slice(0, -1));
                      }
                    }}
                    onBlur={() => addEmails(input)}
                    placeholder={chips.length ? "Add more emails" : "Add emails here"}
                    className="min-w-[130px] flex-1 bg-transparent px-2 py-1 text-sm text-[var(--n0-text-primary)] outline-none placeholder:text-[#9AA0A6]"
                  />
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                  >
                    {permission}
                    <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={6}
                  className="z-[1300] min-w-[140px] rounded-lg border border-[var(--n0-border-primary)] bg-white p-1.5 shadow-[0_12px_32px_rgba(32,46,60,0.14)]"
                >
                  {(["View", "Edit", "Admin"] as SharePermission[]).map((role) => (
                    <DropdownMenuItem
                      key={role}
                      onSelect={() => setPermission(role)}
                      className="cursor-pointer rounded-md px-2 py-1.5 text-sm text-[var(--n0-text-primary)] flex items-center justify-between hover:bg-[var(--n0-bg-hover)] focus:bg-[var(--n0-bg-hover)]"
                    >
                      {role}
                      {permission === role ? (
                        <Check className="h-3.5 w-3.5 text-[#3B82F6]" />
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={!canInvite}
            className="h-8 rounded-full border border-[#E6E8EC] bg-[#FAFBFC] px-3 text-xs font-medium text-[#B8BEC7] shadow-none hover:bg-[#F5F7FA] disabled:border-[#E8EBEF] disabled:bg-[#FAFBFC] disabled:text-[#CDD3DB] disabled:opacity-100"
            onClick={handleInvite}
          >
            Invite
          </Button>
        </div>

        {invalidChip ? (
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
            <CircleAlert className="h-3.5 w-3.5" />
            The entered email address is invalid.
          </p>
        ) : null}

        {hasLimitError ? (
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-[#C08100]">
            <CircleAlert className="h-3.5 w-3.5" />
            You can only invite 8 members at a time.
          </p>
        ) : null}

        {!hasError ? (
          <p className="mt-2 inline-flex items-center gap-1 text-xs text-[var(--n0-text-secondary)]">
            <Info className="h-3.5 w-3.5" />
            {helperText}
          </p>
        ) : null}

        <div className={compact ? "mt-3 border-t border-[var(--n0-border-tertiary)] pt-3" : "mt-4 border-t border-[var(--n0-border-tertiary)] pt-4"}>
          <p className="text-sm font-semibold text-[var(--n0-text-primary)]">People with Access</p>
          <button
            type="button"
            onClick={() => setShowPeopleAccess(true)}
            className={
              compact
                ? "mt-2 flex w-full items-center justify-between px-0 py-1 text-left"
                : "mt-3 flex w-full items-center justify-between rounded-xl bg-[var(--n0-bg-tint)] px-3 py-2 text-left"
            }
          >
            <div className="flex items-center">
              {accessPeople.slice(0, 5).map((person, index) => (
                <span
                  key={person.id}
                  className="-ml-1.5 first:ml-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-semibold text-white"
                  style={{ backgroundColor: person.color, zIndex: 10 - index }}
                  title={person.name}
                >
                  {person.initials}
                </span>
              ))}
              <span className="ml-2 text-sm font-semibold text-[var(--n0-text-primary)]">
                {accessPeople.length > 5 ? `+${accessPeople.length - 5} More` : null}
              </span>            
              </div>
            <ChevronRight className="h-4 w-4 text-[var(--n0-text-secondary)]" />
          </button>
        </div>

        <div className={compact ? "mt-3 border-t border-[var(--n0-border-tertiary)] pt-3" : "mt-4 border-t border-[var(--n0-border-tertiary)] pt-4"}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--n0-text-primary)]">Link Access</p>
              <p className="mt-1 text-xs text-[var(--n0-text-secondary)]">Choose who can view this link</p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 rounded-full border border-[var(--n0-border-secondary)] bg-white px-3 text-sm text-[var(--n0-text-primary)] inline-flex items-center gap-2"
                >
                  {linkAccess}
                  <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="z-[1300] w-[220px] rounded-lg border border-[var(--n0-border-primary)] bg-white p-1.5 shadow-[0_12px_32px_rgba(32,46,60,0.14)]"
              >
                {linkAccessOptions.map((option) => (
                  <DropdownMenuItem
                    key={option}
                    onSelect={() => setLinkAccess(option)}
                    className="cursor-pointer rounded-md px-2 py-2 hover:bg-[var(--n0-bg-hover)] focus:bg-[var(--n0-bg-hover)]"
                  >
                    <div className="flex w-full items-start justify-between gap-3">
                      <div className="text-left">
                        <p className="text-sm text-[var(--n0-text-primary)]">{option}</p>
                        <p className="text-[11px] text-[var(--n0-text-secondary)]">
                          {option === "Only Invited"
                            ? "Limited to this project"
                            : option === "Workspace"
                              ? "Anyone in workspace"
                              : "Anyone on web."}
                        </p>
                      </div>
                      {linkAccess === option ? (
                        <Check className="mt-0.5 h-3.5 w-3.5 text-[#3B82F6]" />
                      ) : null}
                    </div>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {copySuccess ? (
            <div className="mt-3 flex h-10 items-center justify-center gap-2 rounded-full border border-[#36A463] bg-[#ECFDF3] text-sm font-semibold text-[#19703A]">
              <CheckCircle2 className="h-4 w-4" />
              Link copied
            </div>
          ) : (
            <Button
              variant="primary"
              className="mt-3 h-10 w-full rounded-full text-sm"
              onClick={handleCopyLink}
            >
              Copy &amp; Share link
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

