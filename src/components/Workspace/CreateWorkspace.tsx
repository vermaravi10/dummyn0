"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { X, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface CreateWorkspaceProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate?: (workspaceName: string) => void;
}

type ValidationError = "empty" | "exceeds" | null;

export function CreateWorkspace({
  open,
  onOpenChange,
  onCreate,
}: CreateWorkspaceProps) {
  const [workspaceName, setWorkspaceName] = useState("");
  const [error, setError] = useState<ValidationError>(null);
  const [touched, setTouched] = useState(false);

  const MAX_LENGTH = 50;
  const currentLength = workspaceName?.length ?? 0;
  const exceedsLimit = currentLength > MAX_LENGTH;
  const isEmpty = !workspaceName?.trim();

  useEffect(() => {
    if (!open) {
      // Reset form when modal closes
      setWorkspaceName("");
      setError(null);
      setTouched(false);
    }
  }, [open]);

  useEffect(() => {
    if (touched) {
      if (isEmpty) {
        setError("empty");
      } else if (exceedsLimit) {
        setError("exceeds");
      } else {
        setError(null);
      }
    }
  }, [workspaceName, touched, isEmpty, exceedsLimit]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e?.target?.value ?? "";
    setWorkspaceName(value);
    if (!touched) {
      setTouched(true);
    }
  };

  const handleInputBlur = () => {
    setTouched(true);
  };

  const handleCancel = () => {
    onOpenChange(false);
  };

  const handleCreate = () => {
    setTouched(true);

    if (isEmpty) {
      setError("empty");
      return;
    }

    if (exceedsLimit) {
      setError("exceeds");
      return;
    }

    onCreate?.(workspaceName.trim());
    onOpenChange(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e?.key === "Enter" && !isEmpty && !exceedsLimit) {
      handleCreate();
    }
  };

  const hasError = error !== null;
  const counterColor = error ? "text-[#DC2626]" : "text-[var(--n0-text-secondary)]";
  const inputBorderColor = hasError
    ? "border-[#DC2626] focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
    : "border-[var(--n0-border-primary)] focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:border-[var(--n0-input-border-active)]";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1350]"
        showCloseButton={false}
        className={cn(
          "z-[1351] w-full max-w-[500px] gap-0 !rounded-[24px] border border-[var(--n0-border-primary)] bg-white p-6 shadow-[0_10px_18px_-2px_rgba(16,25,40,0.07)]"
        )}
      >
        {/* Header with Close Button */}
        <DialogHeader className="flex-row items-center justify-between space-y-0 pb-6">
          <DialogTitle className="text-lg font-semibold leading-[1.25] text-[var(--n0-text-primary)]">
            Create new workspace
          </DialogTitle>
          <Button
            type="button"
            variant="tertiary"
            size="icon-md"
            onClick={handleCancel}
            className="h-10 w-10 shrink-0 rounded-full"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5 text-[var(--n0-text-primary)]" />
          </Button>
        </DialogHeader>

        {/* Form Content */}
        <div className="space-y-4">
          {/* Workspace Name Label */}
          <div className="space-y-1">
            <label
              htmlFor="workspace-name"
              className="block text-base font-medium text-[var(--n0-text-primary)]"
            >
              Workspace Name
            </label>

            {/* Input Field with Character Counter */}
            <div className="relative">
              <Input
                id="workspace-name"
                type="text"
                value={workspaceName}
                onChange={handleInputChange}
                onBlur={handleInputBlur}
                onKeyDown={handleKeyDown}
                placeholder="Enter Workspace Name"
                maxLength={MAX_LENGTH + 10} // Allow typing beyond limit to show error
                className={cn(
                  "h-10 w-full rounded-[12px] border px-[14px] pr-16 text-base font-medium text-[var(--n0-text-primary)]",
                  "focus-visible:outline-none",
                  inputBorderColor,
                  "bg-white placeholder:text-[var(--n0-text-muted)]"
                )}
                aria-invalid={hasError}
                aria-describedby={hasError ? "workspace-name-error" : undefined}
              />
              {/* Character Counter */}
              <div
                className={cn(
                  "absolute right-3 top-1/2 -translate-y-1/2 text-xs font-normal pointer-events-none select-none",
                  counterColor
                )}
              >
                {currentLength}/{MAX_LENGTH}
              </div>
            </div>

            {/* Reserved error slot to prevent modal height jerk */}
            <div className="min-h-[24px]">
              {hasError && (
                <div
                  id="workspace-name-error"
                  className="flex items-start gap-1.5 text-sm text-[#DC2626]"
                  role="alert"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                  <span>
                    {error === "empty"
                      ? "You must have to give your workspace a name."
                      : error === "exceeds"
                        ? "Your workspace name is exceeding 50 characters."
                        : ""}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-2">
          <Button
            variant="secondary"
            onClick={handleCancel}
            className="h-10 w-[98px] rounded-[28px] border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-3 py-4 text-sm font-medium text-[var(--n0-text-primary)]"
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleCreate}
            className="h-10 w-[98px] rounded-[28px] bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] px-3 py-4 text-sm font-medium text-white shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)]"
          >
            Create
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

