"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PeopleMember } from "./types";
import { notifyKey } from "@/lib/notify";
import { Check, Copy, OctagonAlert } from "lucide-react";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";

interface RemoveMemberDialogProps {
  open: boolean;
  member: PeopleMember | null;
  onCancel: () => void;
  onConfirm: (member: PeopleMember) => void;
}

export function RemoveMemberDialog({
  open,
  member,
  onCancel,
  onConfirm,
}: RemoveMemberDialogProps) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { copiedKey, copyToClipboard } = useCopyFeedback();

  const firstName = useMemo(() => member?.name?.split(" ")[0] ?? "", [member]);
  const memberLabel = member?.name || "";

  useEffect(() => {
    if (open) {
      setValue("");
      setError(null);
    }
  }, [open]);

  const handleConfirm = () => {
    if (!member) return;
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Please enter the member first name.");
      inputRef.current?.focus();
      return;
    }
    if (trimmed.toLowerCase() !== firstName.toLowerCase()) {
      setError("First name does not match. Please recheck and try again.");
      inputRef.current?.focus();
      return;
    }
    onConfirm(member);
    notifyKey("people.remove.one.success");
  };

  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent
        showCloseButton
        overlayClassName="bg-black/70 z-[1110]"
        className="max-w-md w-[calc(100%-2rem)] p-0 z-[1111] !rounded-[20px] border border-[var(--n0-border-primary)] shadow-2xl"
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-lg font-semibold text-[var(--n0-text-primary)]">
            Remove Member
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 space-y-4">
          <div className="space-y-2 text-sm text-[var(--n0-text-primary)]">
            <p className="font-semibold">
              Are you sure you want to remove this member?{" "}
              <span className="font-normal text-[var(--n0-text-secondary)]">
                Please confirm below & click remove member.
              </span>
            </p>
            {member && (
              <p className="text-xs text-[var(--n0-text-secondary)]">
                Enter member first name{" "}
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--n0-bg-tag)] px-3 py-1 text-xs font-semibold text-[#1D283A]">
                  <span>{firstName}</span>
                  <button
                    type="button"
                    aria-label="Copy member name"
                    onClick={() => copyToClipboard(firstName, "member-name")}
                    className="p-1 rounded hover:bg-[#dbe6ff]"
                  >
                    {copiedKey === "member-name" ? (
                      <Check size={12} className="text-[var(--n0-text-success)]" />
                    ) : (
                      <Copy size={12} />
                    )}
                  </button>
                </span>{" "}
                to confirm deletion.
              </p>
            )}

          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">
              Enter member first name
            </label>
            <Input
              ref={inputRef}
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              placeholder="Member first name"
              className={`h-11 rounded-lg border ${error ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"}`}
            />
            {error && (
              <div role="alert" className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <OctagonAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
                <span>{error}</span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="px-6 py-4">
          <div className="ml-auto flex items-center gap-3">
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button variant="delete" onClick={handleConfirm}>
              Remove Member
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

