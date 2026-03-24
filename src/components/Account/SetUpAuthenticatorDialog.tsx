"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ChevronRight, X } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface SetUpAuthenticatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified?: () => void;
}

const EXPECTED_CODE = "123456";
const MANUAL_ENTRY_CODE = "A1B2C3D4E5F6G7H8I9J0KL12M3N4O5P6";

export function SetUpAuthenticatorDialog({
  open,
  onOpenChange,
  onVerified,
}: SetUpAuthenticatorDialogProps) {
  const [code, setCode] = useState("");
  const [showManualCode, setShowManualCode] = useState(false);
  const [error, setError] = useState("");

  const canVerify = code.length === 6;

  useEffect(() => {
    if (!open) {
      setCode("");
      setError("");
      setShowManualCode(false);
    }
  }, [open]);

  const codeDigits = useMemo(() => {
    const chars = code.split("");
    return Array.from({ length: 6 }, (_, index) => chars[index] ?? "");
  }, [code]);

  const handleChange = (value: string) => {
    const numeric = value.replace(/\D/g, "").slice(0, 6);
    setCode(numeric);
    if (error) setError("");
  };

  const handleVerify = () => {
    if (!canVerify) return;
    if (code !== EXPECTED_CODE) {
      setError("Code doesn't match. Please try again.");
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
            Set up Authenticator App
          </DialogTitle>
          <DialogDescription className="pr-8 pt-1 text-xs text-[var(--n0-text-secondary)]">
            Scan the QR code with your authenticator app, then enter the 6-digit
            code.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-4 top-4 rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close authenticator dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </DialogHeader>

        <div className="space-y-4 px-6 pb-5 pt-3">
          <div className="flex justify-center">
            <div className="overflow-hidden rounded-md border border-[var(--n0-border-secondary)] bg-white p-1">
              <Image
                src="/assets/qr_scanner.png"
                alt="Authenticator QR code"
                width={160}
                height={160}
                className="h-40 w-40 object-cover"
                priority
              />
            </div>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setShowManualCode((prev) => !prev)}
              className="flex items-center gap-1 text-sm font-medium text-[var(--n0-text-primary)]"
            >
              Manual Entry Code
              <ChevronRight
                className={`h-4 w-4 text-[var(--n0-text-secondary)] transition-transform ${showManualCode ? "rotate-90" : ""}`}
              />
            </button>
            {showManualCode ? (
              <div className="rounded-lg border border-[var(--n0-border-secondary)] bg-[var(--n0-bg-soft)] px-3 py-2 text-xs text-[var(--n0-text-secondary)] break-all">
                {MANUAL_ENTRY_CODE}
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-[var(--n0-text-primary)]">Enter Code</label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={code}
                onChange={(e) => handleChange(e.target.value)}
                className="absolute inset-0 z-10 h-full w-full opacity-0"
                aria-label="Authenticator code"
              />
              <div
                className={`grid grid-cols-6 overflow-hidden rounded-lg border ${
                  error ? "border-[var(--n0-border-danger)]" : "border-[var(--n0-border-secondary)]"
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
            {error ? (
              <div className="flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{error}</span>
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleVerify} disabled={!canVerify}>
              Verify & Enable
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

