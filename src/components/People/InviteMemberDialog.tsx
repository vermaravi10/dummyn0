"use client";

import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, X } from "lucide-react";
import { PeopleRole } from "./types";

const roles: { value: PeopleRole; helper: string }[] = [
  { value: "Owner", helper: "Full control over workspace and billing" },
  { value: "Admin", helper: "Manage members and workspace settings" },
  { value: "Editor", helper: "Create and edit content" },
  { value: "Viewer", helper: "View-only access" },
];
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

interface InviteMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInvite?: (emails: string[], role: PeopleRole) => void;
}

export function InviteMemberDialog({
  open,
  onOpenChange,
  onInvite,
}: InviteMemberDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState("");
  const [emails, setEmails] = useState<{ value: string; valid: boolean }[]>([]);
  const [role, setRole] = useState<PeopleRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasValidEmails = useMemo(
    () => emails.some((e) => e.valid),
    [emails]
  );

  const resetState = () => {
    setInput("");
    setEmails([]);
    setRole(null);
    setError(null);
  };

  const handleClose = () => {
    onOpenChange(false);
    resetState();
  };

  const addEmails = (raw: string) => {
    const parts = raw
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    if (!parts.length) return;
    setEmails((prev) => {
      const existing = new Set(prev.map((e) => e.value.toLowerCase()));
      const next: { value: string; valid: boolean }[] = [...prev];
      parts.forEach((p) => {
        const lower = p.toLowerCase();
        if (existing.has(lower)) return;
        next.push({ value: p, valid: emailRegex.test(p) });
        existing.add(lower);
      });
      return next;
    });
    setInput("");
    setError(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addEmails(input);
    } else if (e.key === "Backspace" && !input && emails.length) {
      setEmails((prev) => prev.slice(0, -1));
    }
  };

  const removeEmail = (value: string) => {
    setEmails((prev) => prev.filter((e) => e.value !== value));
  };

  const handleInvite = () => {
    if (!hasValidEmails) {
      setError("Please add at least one valid email.");
      inputRef.current?.focus();
      return;
    }
    if (!role) {
      setError("Please select a role.");
      return;
    }
    const validEmails = emails.filter((e) => e.valid).map((e) => e.value);
    onInvite?.(validEmails, role);
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton
        overlayClassName="bg-black/70 z-[1110]"
        className="max-w-md w-[calc(100%-2rem)] p-0 z-[1111] !rounded-[20px] border border-[var(--n0-border-primary)] shadow-2xl"
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-lg font-bold text-[var(--n0-text-primary)]">
            Invite Member
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">
              Add Member Email ID
            </label>
            <div className="min-h-[44px] rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 py-2 flex flex-wrap items-center gap-2">
              {emails.map((email) => (
                <span
                  key={email.value}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
                    email.valid
                      ? "bg-[#F3F6FB] text-[var(--n0-text-primary)] border border-[var(--n0-border-secondary)]"
                      : "bg-[#FEEDEC] text-[#B42318] border border-[#F3C5C2]"
                  }`}
                >
                  {email.value}
                  <button
                    type="button"
                    onClick={() => removeEmail(email.value)}
                    className="hover:opacity-70"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={() => addEmails(input)}
                className="flex-1 min-w-[140px] bg-transparent text-sm outline-none placeholder:text-[#9AA0A6]"
                placeholder={
                  emails.length ? "Add more emails" : "Add comma separated emails"
                }
              />
            </div>
            {error && !hasValidEmails && (
              <p className="text-xs text-[#B42318] pt-1">{error}</p>
            )}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">Role</label>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="w-full h-11 rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 flex items-center justify-between text-sm text-[var(--n0-text-primary)] hover:bg-[#F8FAFF]">
                  <span className="truncate">
                    {role ? role : "Select Role"}
                  </span>
                  <ChevronDown size={16} className="text-[#9AA0A6]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                side="bottom"
                sideOffset={6}
                collisionPadding={12}
                style={{ minWidth: "var(--radix-dropdown-menu-trigger-width)" }}
                className="z-[1300] rounded-xl border border-[var(--n0-border-secondary)] bg-white shadow-[0_16px_34px_rgba(0,0,0,0.12)] px-2 py-2"
              >
                {roles.map((r) => (
                  <DropdownMenuItem
                    key={r.value}
                    className="flex items-center justify-between text-sm text-[var(--n0-text-primary)] rounded-lg px-3 py-3 hover:bg-[#F5F7FB]"
                    onSelect={(e) => {
                      setRole(r.value);
                      setError(null);
                    }}
                  >
                    <div className="flex flex-col text-left">
                      <span className="font-semibold text-[var(--n0-text-primary)]">{r.value}</span>
                      <span className="text-[12px] text-[var(--n0-text-secondary)]">
                        {r.helper}
                      </span>
                    </div>
                    {role === r.value && (
                      <span className="text-[11px] text-[var(--n0-text-secondary)]">
                        {"\u2713"}
                      </span>
                    )}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            {error && role === null && (
              <p className="text-xs text-[#B42318]">{error}</p>
            )}
          </div>
        </div>

        <DialogFooter className="px-6 py-4 flex justify-end gap-3">
          <Button variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleInvite}
          >
            Invite User
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

