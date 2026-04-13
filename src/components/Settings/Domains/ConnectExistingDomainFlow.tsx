"use client";

import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CircleCheckBig,
  Copy,
  Info,
  Link,
  Link2,
  Lock,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";

export type ConnectDomainStep =
  | "intro"
  | "add-domain"
  | "connect-method"
  | "share-dev"
  | "analysing"
  | "success";

export type DomainErrorType = null | "already-used" | "not-root-domain";

interface ConnectExistingDomainFlowProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LogoPair({ variant = "arrow" }: { variant?: "arrow" | "equals" }) {
  return (
    <div className="inline-flex items-center justify-center gap-3 rounded-2xl bg-[var(--n0-bg-hover)] px-8 py-8">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white shadow-sm">
        <span className="text-base font-bold tracking-tight text-[#7C3AED]">
          No
        </span>
      </div>
      {variant === "arrow" ? (
        <div className="flex shrink-0 items-center justify-center text-[var(--n0-text-primary)]">
          <ArrowLeftRight className="h-6 w-6" strokeWidth={2} />
        </div>
      ) : (
        <span className="shrink-0 text-[var(--n0-text-secondary)] font-medium">=</span>
      )}
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#0D9488] shadow-sm">
        <span className="text-base font-bold tracking-tight text-white">
          n0
        </span>
      </div>
    </div>
  );
}

export function ConnectExistingDomainFlow({
  open,
  onOpenChange,
}: ConnectExistingDomainFlowProps) {
  const [step, setStep] = useState<ConnectDomainStep>("intro");
  const [domain, setDomain] = useState("");
  const [useSubdomain, setUseSubdomain] = useState(false);
  const [domainError, setDomainError] = useState<DomainErrorType>(null);
  const [connectMode, setConnectMode] = useState<"auto" | "manual">("auto");
  const [recordsConfirmed, setRecordsConfirmed] = useState(false);
  const { copiedKey, copyToClipboard } = useCopyFeedback();

  const displayDomain = domain || "www.busymy.com";
  const rootDomain = displayDomain.replace(/^www\./, "") || "busymy.com";
  const shareLink =
    "https://app.goentri.com/share/879676833252345..";

  const resetFlow = () => {
    setStep("intro");
    setDomain("");
    setUseSubdomain(false);
    setDomainError(null);
    setConnectMode("auto");
    setRecordsConfirmed(false);
  };

  const handleClose = (nextOpen: boolean) => {
    if (!nextOpen) resetFlow();
    onOpenChange(nextOpen);
  };

  const handleIntroContinue = () => setStep("add-domain");

  const validateDomain = (): boolean => {
    const value = domain.trim();
    if (!value) {
      setDomainError(null);
      return false;
    }
    if (value === "busymy.app") {
      setDomainError("already-used");
      return false;
    }
    if (value.includes("www.") && !useSubdomain) {
      setDomainError("not-root-domain");
      return false;
    }
    setDomainError(null);
    return true;
  };

  const handleAddDomainContinue = () => {
    if (!domain.trim()) return;
    if (!validateDomain()) return;
    setStep("connect-method");
  };

  const handleConnectProvider = () => setStep("analysing");
  const handleManualNext = () => setStep("analysing");
  const handleDone = () => handleClose(false);

  // Simulate analysing completion after delay
  useEffect(() => {
    if (step !== "analysing") return;
    const t = setTimeout(() => setStep("success"), 2500);
    return () => clearTimeout(t);
  }, [step]);

  const showBack =
    step !== "intro" &&
    step !== "success" &&
    step !== "analysing";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        showCloseButton={false}
        overlayClassName="z-[1399] bg-black/30 backdrop-blur-sm"
        className="z-[1400] w-[calc(100vw-1.25rem)] sm:w-[95vw] max-w-lg min-h-[460px] sm:min-h-[500px] max-h-[90vh] flex flex-col rounded-[32px] sm:rounded-[32px] border border-[var(--n0-border-primary)] bg-white p-0 shadow-xl"
      >
        <DialogTitle className="sr-only">Connect existing domain</DialogTitle>

        {/* Header: back + close (no divider below) */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-5">
          <div className="w-10">
            {showBack && (
              <button
                type="button"
                onClick={() => {
                  if (step === "add-domain") setStep("intro");
                  else if (step === "connect-method") setStep("add-domain");
                  else if (step === "share-dev") setStep("connect-method");
                }}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => handleClose(false)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] ml-auto"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 pb-6 sm:px-6 sm:pb-8 flex flex-col gap-4">
          {/* Step: Intro */}
          {step === "intro" && (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="w-full mt-1 rounded-2xl bg-[var(--n0-bg-hover)] px-5 py-4 flex justify-center">
                  <LogoPair />
                </div>
                <h2 className="mt-6 text-center text-xl font-semibold text-[var(--n0-text-primary)] sm:text-2xl">
                  Connect your domain with n0.app
                </h2>
                <ul className="mt-6 space-y-4">
                  <li className="flex gap-1">
                    <div className="flex h-10 w-10 shrink-0 items-start justify-end rounded-lg ">
                      <Lock className="h-5 w-5 text-[var(--n0-text-secondary)] pt-1" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                        Secure
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--n0-text-secondary)]">
                        Encrypted login protects your personal data.
                      </p>
                    </div>
                  </li>
                  <li className="flex gap-1">
                    <div className="flex h-10 w-10 shrink-0 items-start justify-end rounded-lg">
                      <CircleCheckBig className="h-5 w-5 text-[var(--n0-text-secondary)] pt-1" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[var(--n0-text-primary)]">Easy</p>
                      <p className="mt-0.5 text-xs text-[var(--n0-text-secondary)]">
                        No developer needed, automatically configure your domain
                        settings to work.
                      </p>
                    </div>
                  </li>
                </ul>
              </div>
              <Button
                className="mt-8 w-full rounded-full py-6 text-sm font-medium"
                variant="primary"
                onClick={handleIntroContinue}
              >
                Continue
              </Button>
            </div>
          )}

          {/* Step: Please add your Domain */}
          {step === "add-domain" && (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="w-full mt-1 rounded-2xl bg-[var(--n0-bg-hover)] px-5 py-4 flex justify-center">
                  <LogoPair />
                </div>
                <h2 className="mt-6 text-center text-lg font-semibold text-[var(--n0-text-primary)] sm:text-xl">
                  Please add your Domain
                </h2>
                <div className="mt-6 space-y-4">
                  <div>
                    <label className="text-sm font-medium text-[var(--n0-text-primary)]">
                      Domain
                    </label>
                    <Input
                      value={domain}
                      onChange={(e) => {
                        setDomain(e.target.value);
                        setDomainError(null);
                      }}
                      placeholder="Enter Domain URL"
                      className={cn(
                        "mt-1.5 h-11 rounded-xl border bg-white text-sm",
                        domainError &&
                          "border-[var(--n0-border-danger)] focus-visible:ring-[#D32822]",
                      )}
                    />
                    {domainError === "already-used" && (
                      <p className="mt-1.5 flex items-center gap-2 text-xs text-[var(--n0-text-danger)]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D32822] text-white text-[10px]">
                          !
                        </span>
                        Domain Already used somewhere.
                      </p>
                    )}
                    {domainError === "not-root-domain" && (
                      <p className="mt-1.5 flex items-center gap-2 text-xs text-[var(--n0-text-danger)]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D32822] text-white text-[10px]">
                          !
                        </span>
                        It&apos;s not a root domain. Click the checkbox below
                        and try again.
                      </p>
                    )}
                    {!domainError && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--n0-text-secondary)]">
                        <Info className="h-3.5 w-3.5" />
                        Check the box below if you want a subdomain.
                      </p>
                    )}
                  </div>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={useSubdomain}
                      onChange={(e) => setUseSubdomain(e.target.checked)}
                      className="h-4 w-4 rounded border-[#D8DEE8] text-[#3C6FC8]"
                    />
                    <span className="text-sm text-[var(--n0-text-primary)]">
                      I want to use a subdomain
                    </span>
                  </label>
                </div>
              </div>
              <Button
                className="mt-8 w-full rounded-full py-6 text-sm font-medium"
                variant="primary"
                onClick={handleAddDomainContinue}
              >
                Continue
              </Button>
            </div>
          )}

          {/* Step: Connect method (Auto / Manual) */}
          {step === "connect-method" && (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="flex gap-2 rounded-xl bg-[var(--n0-bg-hover)] p-1">
                  <button
                    type="button"
                    onClick={() => setConnectMode("auto")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-colors",
                      connectMode === "auto"
                        ? "bg-white text-[#3C6FC8] shadow-sm"
                        : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
                    )}
                  >
                    <Sparkles className="h-4 w-4" />
                    Auto-Connect
                  </button>
                  <button
                    type="button"
                    onClick={() => setConnectMode("manual")}
                    className={cn(
                      "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-colors",
                      connectMode === "manual"
                        ? "bg-white text-[#3C6FC8] shadow-sm"
                        : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
                    )}
                  >
                    <Wrench className="h-4 w-4" />
                    Manual Connect
                  </button>
                </div>

                {connectMode === "auto" && (
                  <>
                    <h2 className="mt-6 text-center text-lg font-semibold text-[var(--n0-text-primary)]">
                      Connect your Domain
                      <br />
                      Automatically
                    </h2>
                    <p className="mt-2 text-center text-sm text-[var(--n0-text-secondary)] max-w-sm mx-auto">
                      Once you log in with the required credentials, you will be
                      automatically connected to your domain provider.
                    </p>
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--n0-border-primary)] bg-[#F4F6FB] px-3 py-2.5">
                      <Link className="h-4 w-4 shrink-0 text-[var(--n0-text-secondary)]" />
                      <span className="text-sm text-[var(--n0-text-primary)] truncate">
                        {displayDomain}
                      </span>
                    </div>
                    <p className="mt-3 text-center font-bold text-xs text-[var(--n0-text-secondary)] max-w-sm mx-auto">
                      No manual DNS edits â€¢ Takes ~30 seconds â€¢ Safe &
                      reversible anytime.
                    </p>
                  </>
                )}

                {connectMode === "manual" && (
                  <>
                    <h2 className="mt-6 text-center text-lg font-semibold text-[var(--n0-text-primary)]">
                      Please add these records
                    </h2>
                    <p className="mt-1 text-center text-sm text-[var(--n0-text-secondary)]">
                      You are trying to add records for{" "}
                      <strong>{rootDomain}</strong>
                    </p>
                    <div className="mt-4 overflow-hidden rounded-xl border border-[var(--n0-border-primary)]">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--n0-border-primary)] bg-[#F8FAFF]">
                            <th className="px-3 py-2.5 font-medium text-[var(--n0-text-primary)]">
                              Record Type
                            </th>
                            <th className="px-3 py-2.5 font-medium text-[var(--n0-text-primary)]">
                              Host Name
                            </th>
                            <th className="px-3 py-2.5 font-medium text-[var(--n0-text-primary)]">
                              Required Value
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="border-b border-[var(--n0-border-primary)]">
                            <td className="px-3 py-2.5 text-[var(--n0-text-primary)]">A</td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F6FB] px-2 py-1 font-mono text-xs">
                                www.
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard("www.", "dns-host-www")
                                  }
                                  className="text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
                                  aria-label="Copy"
                                >
                                  {copiedKey === "dns-host-www" ? (
                                    <Check className="h-3.5 w-3.5 text-[var(--n0-text-success)]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F6FB] px-2 py-1 font-mono text-xs">
                                185.158.133.1
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(
                                      "185.158.133.1",
                                      "dns-value-1",
                                    )
                                  }
                                  className="text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
                                  aria-label="Copy"
                                >
                                  {copiedKey === "dns-value-1" ? (
                                    <Check className="h-3.5 w-3.5 text-[var(--n0-text-success)]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </span>
                            </td>
                          </tr>
                          <tr className="border-b border-[var(--n0-border-primary)]">
                            <td className="px-3 py-2.5 text-[var(--n0-text-primary)]">A</td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F6FB] px-2 py-1 font-mono text-xs">
                                @
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard("@", "dns-host-at")
                                  }
                                  className="text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
                                  aria-label="Copy"
                                >
                                  {copiedKey === "dns-host-at" ? (
                                    <Check className="h-3.5 w-3.5 text-[var(--n0-text-success)]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F6FB] px-2 py-1 font-mono text-xs">
                                185.158.133.1
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyToClipboard(
                                      "185.158.133.1",
                                      "dns-value-2",
                                    )
                                  }
                                  className="text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
                                  aria-label="Copy"
                                >
                                  {copiedKey === "dns-value-2" ? (
                                    <Check className="h-3.5 w-3.5 text-[var(--n0-text-success)]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </span>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <label className="mt-4 flex cursor-pointer items-start gap-2">
                      <input
                        type="checkbox"
                        checked={recordsConfirmed}
                        onChange={(e) => setRecordsConfirmed(e.target.checked)}
                        className="mt-1 h-4 w-4 rounded border-[#D8DEE8] text-[#3C6FC8]"
                      />
                      <span className="text-sm text-[var(--n0-text-primary)]">
                        I&apos;ve updated both records in the provider&apos;s
                        domain portal.
                      </span>
                    </label>
                  </>
                )}
              </div>

              {connectMode === "auto" && (
                <Button
                  className="mt-6 w-full rounded-full py-6 text-sm font-medium"
                  variant="primary"
                  onClick={handleConnectProvider}
                >
                  Connect with Domain Provider
                </Button>
              )}

              {connectMode === "manual" && (
                <div className="mt-6 flex gap-3">
                  <Button
                    variant="secondary"
                    className="flex-1 rounded-full py-6 text-sm"
                    onClick={() => setStep("share-dev")}
                  >
                    Share with Dev.
                  </Button>
                  <Button
                    variant="primary"
                    className="flex-1 rounded-full py-6 text-sm"
                    onClick={handleManualNext}
                  >
                    Next
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Step: Share with Developer */}
          {step === "share-dev" && (
            <div className="flex flex-1 flex-col justify-between pt-6 sm:pt-8">
              <div className="space-y-3">
                <h2 className="text-center text-2xl font-semibold text-[var(--n0-text-primary)] sm:text-[28px]">
                  Share this link with Developer
                </h2>
                <p className="text-center text-base text-[var(--n0-text-secondary)] sm:text-[18px]">
                  Share this link to your developer to complete the setup.
                </p>
              </div>

              <div className="mt-6 rounded-2xl border border-[var(--n0-border-primary)] bg-[#F8FAFF] px-4 py-4 sm:px-5">
                <div className="flex items-center gap-3">
                  <Link className="h-5 w-5 shrink-0 text-[var(--n0-text-secondary)]" />
                  <span className="min-w-0 flex-1 truncate text-base text-[var(--n0-text-primary)] sm:text-[18px]">
                    {shareLink}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <Button
                  variant="secondary"
                  className="h-11 rounded-full border border-[var(--n0-border-primary)] bg-white px-6 text-base font-medium text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                  onClick={() => copyToClipboard(shareLink, "share-link")}
                >
                  {copiedKey === "share-link" ? (
                    <>
                      <Check className="h-5 w-5 text-[var(--n0-text-success)]" />
                      Copied
                    </>
                  ) : (
                    "Copy Link"
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* Step: Analysing */}
          {step === "analysing" && (
            <div className="flex flex-1 flex-col justify-center">
              <div className="w-full mt-1 rounded-2xl bg-[var(--n0-bg-hover)] px-5 py-4 flex justify-center">
                <LogoPair variant="equals" />
              </div>
              <h2 className="mt-6 text-center text-lg font-semibold text-[var(--n0-text-primary)]">
                Analysing your domain
              </h2>
              <ul className="mt-6 space-y-3 flex flex-col items-center">
                {[
                  {
                    label: `Domain analysis for ${rootDomain}`,
                    status: "done",
                  },
                  { label: "Detection for DNS provider", status: "active" },
                  { label: "Getting your setup ready", status: "pending" },
                ].map((item, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-center gap-3"
                  >
                    {item.status === "done" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#16A34A] text-white">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                    {item.status === "active" && (
                      <div className="h-5 w-5 animate-pulse rounded-full border-2 border-[#3C6FC8] bg-white" />
                    )}
                    {item.status === "pending" && (
                      <div className="h-5 w-5 rounded-full border-2 border-[var(--n0-border-primary)] bg-white" />
                    )}
                    <span
                      className={cn(
                        "text-sm text-center",
                        item.status === "done"
                          ? "text-[var(--n0-text-secondary)]"
                          : "text-[var(--n0-text-primary)]",
                      )}
                    >
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Step: Success */}
          {step === "success" && (
            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="w-full mt-1 rounded-2xl bg-[var(--n0-bg-hover)] px-5 py-4 flex justify-center">
                  <LogoPair />
                </div>
                <h2 className="mt-6 text-center text-xl font-semibold text-[var(--n0-text-primary)] sm:text-2xl">
                  You&apos;re All set
                </h2>
                <p className="mt-3 text-center text-sm text-[var(--n0-text-secondary)] max-w-sm mx-auto">
                  After your DNS records are confirmed by your provider,{" "}
                  <span className="font-medium text-[#3C6FC8] underline">
                    {displayDomain}
                  </span>{" "}
                  will be fully connected and ready for use!
                </p>
              </div>
              <Button
                className="mt-8 w-full rounded-full py-6 text-sm font-medium"
                variant="primary"
                onClick={handleDone}
              >
                Done
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

