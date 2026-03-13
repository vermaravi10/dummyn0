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
import { notify } from "@/lib/notify";
import { msg } from "@/lib/constants/messages";
import { Check, Copy } from "lucide-react";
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
    notify.success(msg("people.remove.one.success"));
  };

  return (
    <Dialog open={open} onOpenChange={onCancel}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="max-w-md w-[calc(100%-2rem)] p-0 z-[1111] !rounded-[20px] border border-[#E3ECF5] shadow-2xl"
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="text-lg font-semibold text-[#192028]">
            Remove Member
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 space-y-4">
          <div className="space-y-2 text-sm text-[#192028]">
            <p className="font-semibold">
              Are you sure you want to remove this member?{" "}
              <span className="font-normal text-[#6A6E72]">
                Please confirm below & click remove member.
              </span>
            </p>
            {member && (
              <p className="text-xs text-[#6A6E72]">
                Enter member first name{" "}
                <span className="inline-flex items-center gap-2 rounded-full bg-[#E7EEFF] px-3 py-1 text-xs font-semibold text-[#1D283A]">
                  <span>{firstName}</span>
                  <button
                    type="button"
                    aria-label="Copy member name"
                    onClick={() => copyToClipboard(firstName, "member-name")}
                    className="p-1 rounded hover:bg-[#dbe6ff]"
                  >
                    {copiedKey === "member-name" ? (
                      <Check size={12} className="text-[#16A34A]" />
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
            <label className="text-sm font-medium text-[#192028]">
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
              className={`h-11 rounded-lg border ${error ? "border-[#D32822]" : "border-[#E5E7EB]"}`}
            />
            {error && <p className="text-xs text-[#D32822]">{error}</p>}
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
