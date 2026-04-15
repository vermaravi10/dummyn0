"use client";

import { X } from "lucide-react";
import { Button } from "../ui/button";

interface ConfirmTwoWaySyncDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnableSync?: () => void;
  onDontSync?: () => void;
  zIndexClassName?: string;
}

export function ConfirmTwoWaySyncDialog({
  open,
  onOpenChange,
  onEnableSync,
  onDontSync,
  zIndexClassName = "z-[1440]",
}: ConfirmTwoWaySyncDialogProps) {
  if (!open) return null;

  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} bg-black/55 flex items-center justify-center p-4`}
    >
      <div className="w-full max-w-[390px] rounded-3xl border border-[var(--n0-border-primary)] bg-white shadow-2xl">
        <div className="flex items-start justify-between px-4 pt-4">
          <p className="text-[16px] font-semibold text-[var(--n0-text-primary)]">Confirm 2-way Sync</p>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close confirm sync dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-4">
          <p className="text-[16px] font-semibold leading-[1.25] text-[var(--n0-text-primary)]">
            Auto-Sync your project with your GitHub organisation.
          </p>
          <p className="mt-2 text-[14px] leading-[1.35] text-[var(--n0-text-secondary)]">
            You can edit in N0 and disconnect it later in your settings. It syncs
            automatically, no manual action needed.
          </p>

          <div className="mt-4 flex items-center gap-2">
            <Button
              variant="secondary"
              className="h-10 flex-1 rounded-full text-sm"
              onClick={() => {
                onOpenChange(false);
                onDontSync?.();
              }}
            >
              Don&apos;t Sync
            </Button>
            <Button
              variant="primary"
              className="h-10 flex-1 rounded-full text-sm"
              onClick={() => {
                onOpenChange(false);
                onEnableSync?.();
              }}
            >
              Enable Sync
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

