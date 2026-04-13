"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SignInSSODialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: (tenantId: string) => void;
}

function getTenantError(tenantId: string): string {
  const trimmed = tenantId.trim();
  if (!trimmed) return "Tenant ID is invalid";
  if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) return "Tenant ID is invalid";
  return "";
}

function getProviderError(tenantId: string): string {
  const normalized = tenantId.trim().toLowerCase();
  if (normalized.includes("sso-disabled")) {
    return "SSO is not yet enabled for this company; please contact your IT or Admin team.";
  }
  if (normalized.includes("auth-failed")) {
    return "Authentication failed on your company's login provider. Please connect with your admin team.";
  }
  return "";
}

export function SignInSSODialog({
  open,
  onOpenChange,
  onSuccess,
}: SignInSSODialogProps) {
  const [tenantId, setTenantId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [providerError, setProviderError] = useState("");

  const hasError = useMemo(
    () => Boolean(fieldError || providerError),
    [fieldError, providerError]
  );

  useEffect(() => {
    if (!open) {
      setTenantId("");
      setIsSubmitting(false);
      setFieldError("");
      setProviderError("");
    }
  }, [open]);

  const handleSubmit = async () => {
    const validationError = getTenantError(tenantId);
    if (validationError) {
      setFieldError(validationError);
      setProviderError("");
      return;
    }

    setFieldError("");
    setIsSubmitting(true);

    await new Promise((resolve) => setTimeout(resolve, 700));

    const simulatedProviderError = getProviderError(tenantId);
    if (simulatedProviderError) {
      setProviderError(simulatedProviderError);
      setIsSubmitting(false);
      return;
    }

    setIsSubmitting(false);
    onSuccess?.(tenantId.trim());
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="z-[1111] w-[calc(100%-2rem)] max-w-md !rounded-[20px] border border-[var(--n0-border-primary)] bg-[linear-gradient(155deg,#EEF0FF_0%,#F4F6FF_48%,#FCFDFF_100%)] p-0 shadow-2xl"
      >
        <DialogHeader className="relative px-6 pt-6">
          <DialogTitle className="text-center text-xl font-semibold leading-none text-[var(--n0-text-primary)]">
            Sign in with SSO
          </DialogTitle>
          <DialogDescription className="sr-only">
            Enter your Tenant ID to sign in with SSO.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close sign in with SSO dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 py-5">
          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">Tenant ID</label>
            <Input
              value={tenantId}
              onChange={(e) => {
                setTenantId(e.target.value);
                setFieldError("");
                setProviderError("");
              }}
              placeholder="Enter Tenant ID"
              className={`h-11 rounded-lg text-sm ${
                hasError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"
              } bg-white text-[var(--n0-text-primary)] placeholder:text-[#9AA0A6]`}
            />
            {fieldError ? (
              <div className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{fieldError}</span>
              </div>
            ) : null}
            {providerError ? (
              <div className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{providerError}</span>
              </div>
            ) : null}
          </div>

          <Button
            variant="primary"
            className="h-10 w-full rounded-full text-sm font-medium"
            onClick={handleSubmit}
            loading={isSubmitting}
          >
            {isSubmitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Submit
              </span>
            ) : (
              "Submit"
            )}
          </Button>

          {providerError.includes("Authentication failed") ? (
            <p className="text-center text-xs text-[var(--n0-text-secondary)]">
              Go back to{" "}
              <button
                type="button"
                className="font-semibold text-[var(--n0-text-primary)] underline"
                onClick={() => onOpenChange(false)}
              >
                Log In
              </button>
            </p>
          ) : null}

          <p className="text-center text-xs leading-[1.4] text-[var(--n0-text-secondary)]">
            Your Admin or IT team will give you the Tenant ID. This sign-in
            confirms your enterprise user status. For more details, contact your
            team.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

