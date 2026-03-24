"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SetupPhoneDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified?: () => void;
}

type Step = "phone" | "code";

const EXPECTED_CODE = "123456";

export function SetupPhoneDialog({
  open,
  onOpenChange,
  onVerified,
}: SetupPhoneDialogProps) {
  const [step, setStep] = useState<Step>("phone");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");

  useEffect(() => {
    if (!open) {
      setStep("phone");
      setPhoneNumber("");
      setCode("");
      setCodeError("");
    }
  }, [open]);

  const codeDigits = useMemo(() => {
    const chars = code.split("");
    return Array.from({ length: 6 }, (_, index) => chars[index] ?? "");
  }, [code]);

  const canSendCode = phoneNumber.trim().length >= 10;
  const canVerify = !codeError;

  const handlePhoneChange = (value: string) => {
    const numeric = value.replace(/\D/g, "").slice(0, 10);
    setPhoneNumber(numeric);
  };

  const handleCodeChange = (value: string) => {
    const numeric = value.replace(/\D/g, "").slice(0, 6);
    setCode(numeric);
    if (codeError) setCodeError("");
  };

  const handleSendCode = () => {
    if (!canSendCode) return;
    setStep("code");
  };

  const handleVerify = () => {
    if (!canVerify) return;
    if (code !== EXPECTED_CODE) {
      setCodeError("Code doesn't match. Please try again.");
      return;
    }
    onVerified?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/70 z-[1110]"
        className="z-[1111] w-[calc(100%-2rem)] max-w-md !rounded-[20px] border border-[var(--n0-border-primary)] bg-white p-0 shadow-2xl"
      >
        <DialogHeader className="relative px-6 pt-6">
          <DialogTitle className="text-lg font-semibold text-[var(--n0-text-primary)]">
            Setup Phone
          </DialogTitle>
          <DialogDescription className="pr-8 pt-1 text-xs text-[var(--n0-text-secondary)]">
            Add your phone number to receive 6-digit codes via SMS.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close setup phone dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 pb-5 pt-3">
          {step === "phone" ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--n0-text-primary)]">
                Enter Phone Number
              </label>
              <div className="flex items-center gap-2">
                <div className="h-11 min-w-[72px] rounded-lg border border-[var(--n0-border-secondary)] bg-[var(--n0-bg-soft)] px-3 text-sm text-[var(--n0-text-secondary)] flex items-center">
                  +91
                </div>
                <Input
                  value={phoneNumber}
                  onChange={(e) => handlePhoneChange(e.target.value)}
                  placeholder="00000 00000"
                  className="h-11 rounded-lg border-[var(--n0-border-secondary)]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium text-[var(--n0-text-primary)]">
                Enter Code
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  className="absolute inset-0 z-10 h-full w-full opacity-0"
                  aria-label="Phone verification code"
                />
                <div
                  className={`grid grid-cols-6 overflow-hidden rounded-lg border ${
                    codeError ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"
                  }`}
                >
                  {codeDigits.map((digit, index) => (
                    <div
                      key={index}
                      className={`flex h-10 items-center justify-center text-sm font-medium text-[var(--n0-text-primary)] ${
                        index < 5 ? "border-r border-[var(--n0-border-secondary)]" : ""
                      }`}
                    >
                      {digit}
                    </div>
                  ))}
                </div>
              </div>
              {codeError ? (
                <div className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>{codeError}</span>
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {step === "phone" ? (
              <Button variant="primary" onClick={handleSendCode} disabled={!canSendCode}>
                Send Code
              </Button>
            ) : (
              <Button variant="primary" onClick={handleVerify} disabled={!canVerify}>
                Verify & Enable
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

