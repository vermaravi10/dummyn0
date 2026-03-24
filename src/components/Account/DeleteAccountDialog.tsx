"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, Check, Copy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { notify } from "@/lib/notify";
import { cn } from "@/lib/utils";

type DeleteStep = "reason" | "workspace" | "email";

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceName: string;
  accountEmail: string;
  onDeleteSuccess?: () => void;
}

const DELETE_REASONS = [
  "I didn't find the product useful",
  "It's too confusing",
  "Missing Features",
  "Too Expensive",
  "Privacy Concerns",
  "I'm switching to a different product.",
  "This is a duplicate account",
  "Other",
];

const PERMANENT_DELETE_ITEMS = [
  "Your Active Subscriptions",
  "Any workspaces you own, Unless you transfered ownership.",
  "Your Workspace memberships and invitations",
  "Your account and all associated data",
];

export function DeleteAccountDialog({
  open,
  onOpenChange,
  workspaceName,
  accountEmail,
  onDeleteSuccess,
}: DeleteAccountDialogProps) {
  const [step, setStep] = useState<DeleteStep>("reason");
  const [selectedReasons, setSelectedReasons] = useState<string[]>([]);
  const [workspaceInput, setWorkspaceInput] = useState("");
  const [workspaceError, setWorkspaceError] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [emailError, setEmailError] = useState("");

  const normalizedWorkspace = workspaceName.trim().toLowerCase();
  const normalizedWorkspaceInput = workspaceInput.trim().toLowerCase();
  const normalizedEmail = accountEmail.trim().toLowerCase();
  const normalizedEmailInput = emailInput.trim().toLowerCase();

  const canContinueReason = selectedReasons.length > 0;
  const canProceedWorkspace = normalizedWorkspaceInput === normalizedWorkspace;
  const canDelete = normalizedEmailInput === normalizedEmail;

  const resetState = () => {
    setStep("reason");
    setSelectedReasons([]);
    setWorkspaceInput("");
    setWorkspaceError("");
    setEmailInput("");
    setEmailError("");
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) resetState();
    onOpenChange(nextOpen);
  };

  const toggleReason = (reason: string) => {
    setSelectedReasons((prev) =>
      prev.includes(reason)
        ? prev.filter((item) => item !== reason)
        : [...prev, reason]
    );
  };

  const { copiedKey, copyToClipboard } = useCopyFeedback();

  const handleCopy = async (value: string, key: string) => {
    await copyToClipboard(value, key);
  };

  const handleReasonContinue = () => {
    if (!canContinueReason) return;
    setStep("workspace");
  };

  const handleWorkspaceNext = () => {
    if (!workspaceInput.trim()) {
      setWorkspaceError("Workspace name cannot be empty");
      return;
    }
    if (!canProceedWorkspace) {
      setWorkspaceError("Workspace name doesn't match");
      return;
    }
    setWorkspaceError("");
    setStep("email");
  };

  const handleDelete = () => {
    if (!emailInput.trim()) {
      setEmailError("Email ID cannot be empty");
      return;
    }
    if (!canDelete) {
      setEmailError("email ID doesn't match");
      return;
    }

    setEmailError("");
    handleOpenChange(false);
    onDeleteSuccess?.();
  };

  const title =
    step === "reason"
      ? "Delete Your Account"
      : step === "workspace"
        ? "Delete Account"
        : "Confirm Email";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="z-[1111] w-[calc(100%-1.25rem)] max-w-[460px] !rounded-[18px] border border-[var(--n0-border-primary)] bg-white p-0 shadow-2xl"
      >
        <DialogHeader className="relative px-5 pt-5">
          <DialogTitle className="text-[28px]/none font-semibold text-[var(--n0-text-primary)] md:text-lg">
            {title}
          </DialogTitle>
          <DialogDescription className="mt-2 text-xs text-[var(--n0-text-secondary)]">
            {step === "reason"
              ? "This account will permanently delete your account."
              : step === "workspace"
                ? "Enter workspace name and continue to confirm account deletion."
                : "In order to proceed, please enter the email address of your current account."}
          </DialogDescription>
          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label={`Close ${title} dialog`}
          >
            <X className="h-5 w-5" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-5 pb-5">
          {step === "reason" ? (
            <>
              <div className="rounded-[10px] border border-[#EF4D4B] px-3 py-2">
                <p className="flex items-center gap-1 text-xs font-medium text-[var(--n0-text-danger)]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  This will Permanently Delete:
                </p>
                <ol className="mt-2 space-y-0.5 pl-4 text-xs text-[var(--n0-text-secondary)]">
                  {PERMANENT_DELETE_ITEMS.map((item, index) => (
                    <li key={item}>
                      {index + 1}. {item}
                    </li>
                  ))}
                </ol>
              </div>

              <div>
                <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                  Why are you deleting your account?
                </p>
                <div className="mt-2 space-y-1.5">
                  {DELETE_REASONS.map((reason) => {
                    const checked = selectedReasons.includes(reason);
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => toggleReason(reason)}
                        className="flex w-full items-center gap-2 text-left"
                      >
                        <span
                          className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-sm border border-[var(--n0-border-primary)] bg-white",
                            checked && "border-[#192028] bg-[#192028]"
                          )}
                        >
                          {checked ? <Check className="h-3 w-3 text-white" /> : null}
                        </span>
                        <span className="text-xs text-[var(--n0-text-secondary)]">{reason}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Button
                variant="secondary"
                className="h-9 w-full rounded-full text-xs"
                disabled={!canContinueReason}
                onClick={handleReasonContinue}
              >
                Continue
              </Button>
            </>
          ) : null}

          {step === "workspace" ? (
            <>
              <div className="rounded-[10px] border border-[#E7B000] bg-[#FFFCF2] px-3 py-2">
                <p className="flex items-center gap-1 text-xs text-[#B37700]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  You will lose access to all of the workspace projects & data.
                </p>
              </div>

              <p className="text-xs leading-[1.4] text-[var(--n0-text-primary)]">
                Enter workspace name{" "}
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--n0-border-primary)] bg-[var(--n0-bg-hover)] px-1.5 py-0.5 align-middle text-[11px]"
                  onClick={() => handleCopy(normalizedWorkspace, "workspace")}
                >
                  {normalizedWorkspace}
                  {copiedKey === "workspace" ? (
                    <Check className="h-3 w-3 text-[var(--n0-text-success)]" />
                  ) : (
                    <Copy className="h-3 w-3 text-[var(--n0-text-secondary)]" />
                  )}
                </button>{" "}
                to confirm deletion.
                <br />
                To keep it, transfer ownership to another member before deleting your account.
              </p>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[var(--n0-text-primary)]">
                    Workspace Name
                  </label>
                  <span className="text-[11px] text-[var(--n0-text-secondary)]">
                    {workspaceInput.length}/100
                  </span>
                </div>
                <Input
                  value={workspaceInput}
                  onChange={(e) => {
                    setWorkspaceInput(e.target.value.slice(0, 100));
                    setWorkspaceError("");
                  }}
                  placeholder="Enter Workspace Name"
                  className={cn(
                    "h-9 rounded-lg text-xs",
                    workspaceError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"
                  )}
                />
                {workspaceError ? (
                  <p className="flex items-center gap-1 text-[11px] text-[var(--n0-text-danger)]">
                    <AlertTriangle className="h-3 w-3" />
                    {workspaceError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  className="h-9 flex-1 rounded-full text-xs"
                  onClick={() => setStep("reason")}
                >
                  Back
                </Button>
                <Button
                  variant="delete"
                  className="h-9 flex-1 rounded-full text-xs"
                  disabled={!workspaceInput.trim()}
                  onClick={handleWorkspaceNext}
                >
                  Next
                </Button>
              </div>
            </>
          ) : null}

          {step === "email" ? (
            <>
              <p className="text-xs leading-[1.4] text-[var(--n0-text-primary)]">
                In order to proceed, please enter the email address of{" "}
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--n0-border-primary)] bg-[var(--n0-bg-hover)] px-1.5 py-0.5 align-middle text-[11px]"
                  onClick={() => handleCopy(accountEmail, "email")}
                >
                  {accountEmail}
                  {copiedKey === "email" ? (
                    <Check className="h-3 w-3 text-[var(--n0-text-success)]" />
                  ) : (
                    <Copy className="h-3 w-3 text-[var(--n0-text-secondary)]" />
                  )}
                </button>{" "}
                your current account.
              </p>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--n0-text-primary)]">Email ID</label>
                <Input
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    setEmailError("");
                  }}
                  placeholder="e.g. sample@gmail.com"
                  className={cn(
                    "h-9 rounded-lg text-xs",
                    emailError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"
                  )}
                />
                {emailError ? (
                  <p className="flex items-center gap-1 text-[11px] text-[var(--n0-text-danger)]">
                    <AlertTriangle className="h-3 w-3" />
                    {emailError}
                  </p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  className="h-9 flex-1 rounded-full text-xs"
                  onClick={() => setStep("workspace")}
                >
                  Back
                </Button>
                <Button
                  variant="delete"
                  className="h-9 flex-1 rounded-full text-xs"
                  disabled={!emailInput.trim()}
                  onClick={handleDelete}
                >
                  Delete Account
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

