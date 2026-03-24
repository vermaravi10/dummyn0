"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Check, Copy, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DeleteWorkspaceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceName: string;
  onConfirm: () => void;
}

export function DeleteWorkspaceDialog({
  open,
  onOpenChange,
  workspaceName,
  onConfirm,
}: DeleteWorkspaceDialogProps) {
  const [inputValue, setInputValue] = useState("");
  const [copied, setCopied] = useState(false);

  // Reset input when dialog closes
  useEffect(() => {
    if (!open) {
      setInputValue("");
      setCopied(false);
    }
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(workspaceName.toLowerCase());
      setCopied(true);
      setTimeout(() => setCopied(false), 5000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleConfirm = () => {
    if (inputValue.toLowerCase() === workspaceName.toLowerCase()) {
      onConfirm();
      setInputValue("");
      onOpenChange(false);
    }
  };

  const isConfirmDisabled =
    inputValue.toLowerCase() !== workspaceName.toLowerCase();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/80 z-[1110]"
        className={cn(
          "max-w-md w-[calc(100%-2rem)] z-[1110] p-0 rounded-[24px] bg-white border border-[var(--n0-border-primary)] shadow-2xl overflow-hidden flex flex-col",
          "fixed left-[50%] top-[50%] translate-x-[-50%] translate-y-[-50%]",
          "max-h-[90vh] overflow-y-auto"
        )}
      >
        {/* Close button */}
        <div className="absolute top-4 right-4 z-10">
          <button
            onClick={() => {
              onOpenChange(false);
              setInputValue("");
            }}
            className="p-2 hover:bg-[var(--n0-bg-hover)] rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-[var(--n0-text-primary)]" />
          </button>
        </div>

        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle className="text-lg font-semibold text-[var(--n0-text-primary)] text-left">
            Delete Workspace
          </DialogTitle>
        </DialogHeader>

        <div className="px-6 pb-6 space-y-4">
          {/* Warning Banner */}
          <div className="flex items-start gap-3 p-3 rounded-lg bg-[#FFF7E5] ">
            <AlertTriangle className="w-5 h-5 text-[#B37700] flex-shrink-0 mt-0.5" />
            <p className="text-sm text-[var(--n0-text-primary)] leading-relaxed">
              You will lose access to all of workspace projects & data.
            </p>
          </div>

          {/* Instruction Text with Badge */}
          <div className="space-y-3">
            <div className="text-sm text-[var(--n0-text-primary)] leading-relaxed">
              Enter workspace name{" "}
              <Badge
                variant="outline"
                className={cn(
                  "inline-flex items-center gap-1.5 px-1 py-0.5 mx-1 bg-[var(--n0-bg-hover)] border-[var(--n0-border-primary)] text-[var(--n0-text-primary)] rounded-md cursor-pointer hover:bg-[#E5E7EB] transition-colors active:scale-95",
                  copied && "bg-[#D1FAE5] border-[#10B981]"
                )}
                onClick={handleCopy}
                title={copied ? "Copied!" : "Click to copy"}
              >
                <span className="text-sm font-medium">
                  {workspaceName.toLowerCase()}
                </span>
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-[var(--n0-text-success)] flex-shrink-0" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[var(--n0-text-secondary)] flex-shrink-0" />
                )}
              </Badge>{" "}
              below & delete workspace to confirm.
            </div>

            {/* Input Field */}
            <Input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="w-full h-11 border-[#6F7C8A33] text-sm"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isConfirmDisabled) {
                  handleConfirm();
                }
              }}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                onOpenChange(false);
                setInputValue("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant={"delete"}
              onClick={handleConfirm}
              // disabled={isConfirmDisabled}
            >
              Delete Workspace
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

