"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { X } from "lucide-react";

interface RemoveUserAccessDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

export function RemoveUserAccessDialog({
  open,
  onOpenChange,
  onConfirm,
}: RemoveUserAccessDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[1450] bg-black/55"
        showCloseButton={false}
        className="z-[1451] w-[calc(100%-2rem)] max-w-[430px] rounded-3xl border border-[var(--n0-border-primary)] bg-white p-4 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <DialogTitle className="text-lg leading-none font-semibold text-[var(--n0-text-primary)] pt-5">
            Remove User Access
          </DialogTitle>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close remove user dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-2 text-base leading-[1.35] font-semibold text-[var(--n0-text-primary)]">
          Are you sure you want to remove this user from the project?
        </p>
        <DialogDescription className="mt-2 text-sm leading-[1.35] text-[var(--n0-text-secondary)]">
          User will stay in the workspace but cannot view or edit this project.
        </DialogDescription>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="h-8 rounded-full px-3 text-xs"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant="delete"
            size="sm"
            className="h-8 rounded-full px-3 text-xs"
            onClick={onConfirm}
          >
            Remove user
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

