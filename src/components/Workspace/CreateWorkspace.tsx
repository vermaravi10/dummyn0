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

  const MAX_LENGTH = 100;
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
  const counterColor = error ? "text-[#DC2626]" : "text-[#6B7B94]";
  const inputBorderColor = hasError
    ? "border-[#DC2626] focus:outline-none focus-visible:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
    : "border-[#D8DFE9] focus-visible:ring-1 focus-visible:ring-[#435260] focus-visible:ring-offset-0";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1350]"
        showCloseButton={false}
        className={cn(
          "w-full max-w-sm md:max-w-md p-6 !rounded-[24px] bg-white border border-[var(--n0-border-primary)] shadow-lg z-[1351] "
        )}
      >
        {/* Header with Close Button */}
        <DialogHeader className="relative pb-4">
          <DialogTitle className="text-2xl font-semibold text-[#21293B] pr-8">
            Create new workspace
          </DialogTitle>
          <button
            onClick={handleCancel}
            className="absolute right-0 top-0 p-1 hover:bg-[var(--n0-bg-hover)] rounded-lg transition-colors  "
            aria-label="Close dialog"
          >
            <X className="w-5 h-5 text-[var(--n0-text-primary)]" />
          </button>
        </DialogHeader>

        {/* Form Content */}
        <div className="space-y-4">
          {/* Workspace Name Label */}
          <div className="space-y-2">
            <label
              htmlFor="workspace-name"
              className="text-base font-normal text-[#21293B] block"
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
                  "w-full h-10 px-3 pr-16 rounded-md border text-sm text-[#21293B]",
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

            {/* Error Message */}
            {hasError && (
              <div
                id="workspace-name-error"
                className="flex items-start gap-1.5 text-sm text-[#DC2626]"
                role="alert"
              >
                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                <span>
                  {error === "empty"
                    ? "You must have to give your workspace a name."
                    : error === "exceeds"
                    ? "Your workspace name is exceeding 100 characters."
                    : ""}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-6 ">
          <Button variant="secondary" onClick={handleCancel}>
            Cancel
          </Button>
          <Button variant={"primary"} onClick={handleCreate}>
            Create
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

