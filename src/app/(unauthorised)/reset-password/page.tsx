"use client";

import { PasswordRequirementsMessage } from "@/components/Auth/PasswordRequirements";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { getPasswordRequirements, validatePassword } from "@/lib/validation";
import { ArrowLeft, Check, OctagonAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { assetPath } from "@/lib/assetPath";
import { auth } from "@/lib/auth/auth-service";
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";

/** URL-driven states once the token is evaluated (not loading). */
type ResetLinkStatus = "valid" | "invalid" | "expired";

const EXPIRED_REASONS = new Set([
  "expired",
  "token_expired",
  "link_expired",
  "reset_token_expired",
]);

function resolveResetLinkStatus(searchParams: URLSearchParams): ResetLinkStatus {
  const token = searchParams.get("token")?.trim() ?? "";
  const reason = (
    searchParams.get("reason") ??
    searchParams.get("error") ??
    searchParams.get("status") ??
    ""
  )
    .toLowerCase()
    .trim();

  if (reason && EXPIRED_REASONS.has(reason)) {
    return "expired";
  }

  // Dev / QA: `?token=expired` simulates an expired link without backend.
  if (token.toLowerCase() === "expired") {
    return "expired";
  }

  if (token.length > 0) {
    return "valid";
  }

  return "invalid";
}

function ResetPasswordFlowShell({
  onBack,
  children,
}: {
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <div className="n0-auth-shell h-dvh overflow-hidden md:p-4 lg:p-4">
      <div className="n0-auth-surface relative isolate h-full overflow-hidden md:rounded-[24px]">
        <header className="pointer-events-auto absolute left-0 top-0 z-20 flex items-center gap-3 px-6 pt-12 sm:px-8 md:px-10">
          <button
            type="button"
            onClick={onBack}
            className="-ml-2 rounded-lg p-2 transition-colors hover:bg-black/5"
            aria-label="Go back"
          >
            <ArrowLeft className="h-6 w-6 text-[var(--n0-text-primary)]" />
          </button>
          <Link href="/" aria-label="Go to homepage">
            <Image
              src={assetPath("/assets/YottaLogo.svg")}
              alt="N-zero logo"
              width={70}
              height={30}
              className="h-auto w-[72px]"
              loading="eager"
            />
          </Link>
        </header>

        <main className="flex h-full flex-col items-center justify-start px-6 pb-10 pt-24 sm:px-8 md:justify-center md:px-10 md:py-24">
          <div className="w-full max-w-[420px] md:py-1">
            <div className="mt-10 md:mt-0">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}

function ResetLinkErrorContent({
  status,
  onNavigate,
}: {
  status: Exclude<ResetLinkStatus, "valid">;
  onNavigate: () => void;
}) {
  const copy =
    status === "expired"
      ? {
          title: "Link expired",
          description:
            "Your link has been expired, Please Sign Up again",
          cta: "Go to Sign Up",
        }
      : {
          title: "Invalid link",
          description: "This link may be broken, Please resend email",
          cta: "Go to Home",
        };

  return (
    <div className="flex w-full flex-col items-center justify-center text-center">
      <div className="flex max-w-[min(100%,22rem)] flex-col items-center gap-[clamp(1rem,4vw,1.5rem)]">
        <h1
          className="text-[clamp(1.25rem,5vw,1.75rem)] font-semibold leading-tight tracking-[-0.02em] text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]"
        >
          {copy.title}
        </h1>
        <p className="text-[clamp(0.875rem,3.5vw,1rem)] font-normal leading-relaxed text-[var(--n0-text-secondary)] [font-family:var(--font-family-base)]">
          {copy.description}
        </p>
        <Button
          type="button"
          variant="primary"
          size="lg"
          className="mt-1 h-12 w-full min-w-[200px] rounded-[999px] px-8 text-[15px] font-medium text-white [font-family:var(--font-family-base)]"
          onClick={onNavigate}
        >
          {copy.cta}
        </Button>
      </div>
    </div>
  );
}

function ResetPasswordClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history?.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  };

  const [linkStatus, setLinkStatus] = useState<ResetLinkStatus | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPasswordError, setNewPasswordError] = useState(false);
  const [newPasswordErrorMessage, setNewPasswordErrorMessage] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState(false);
  const [confirmPasswordErrorMessage, setConfirmPasswordErrorMessage] =
    useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    setLinkStatus(resolveResetLinkStatus(searchParams));
  }, [searchParams]);

  const passwordRequirements = getPasswordRequirements(newPassword);

  const handleNewPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewPassword(e.target.value);
    setNewPasswordError(false);
    setNewPasswordErrorMessage("");
    setStatusMessage("");
  };

  const handleConfirmPasswordChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    setConfirmPassword(e.target.value);
    setConfirmPasswordError(false);
    setConfirmPasswordErrorMessage("");
    setStatusMessage("");
  };

  const handleResetPassword = async () => {
    if (isSubmitting) return;
    let hasError = false;

    // Check if new password is empty
    if (!newPassword) {
      setNewPasswordError(true);
      setNewPasswordErrorMessage("Please enter new password");
      hasError = true;
    }
    // Validate new password requirements
    else if (!validatePassword(newPassword)) {
      setNewPasswordError(true);
      setNewPasswordErrorMessage("");
      hasError = true;
    }

    // Check if confirm password is empty
    if (!confirmPassword) {
      setConfirmPasswordError(true);
      setConfirmPasswordErrorMessage("Please re-enter new password");
      hasError = true;
    }
    // Check if passwords match
    else if (newPassword !== confirmPassword) {
      setConfirmPasswordError(true);
      setConfirmPasswordErrorMessage("Password does not match");
      hasError = true;
    }

    if (hasError) return;

    const token = searchParams.get("token")?.trim() ?? "";
    if (!token) {
      setLinkStatus("invalid");
      return;
    }

    setIsSubmitting(true);
    setStatusMessage("");
    try {
      await auth.resetPassword(token, newPassword);
      // Success - show success screen
      setIsSuccess(true);
      setNewPasswordError(false);
      setNewPasswordErrorMessage("");
      setConfirmPasswordError(false);
      setConfirmPasswordErrorMessage("");

      // Redirect to login after 3 seconds
      setTimeout(() => {
        router.push("/login");
      }, 3000);
    } catch (error) {
      const normalized = toAppError(error, { scope: "auth" });
      const errorText = `${normalized.message} ${normalized.code}`.toLowerCase();
      const isExpired =
        errorText.includes("expired") || errorText.includes("token_expired");

      if (isExpired) {
        setLinkStatus("expired");
        return;
      }

      setStatusMessage(appErrorMessage(normalized, { scope: "auth" }));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Loading state
  if (linkStatus === null) {
    return (
      <ResetPasswordFlowShell onBack={handleBack}>
        <div className="flex justify-center py-16">
          <div className="animate-pulse text-[var(--n0-text-primary)]">
            Loading...
          </div>
        </div>
      </ResetPasswordFlowShell>
    );
  }

  if (linkStatus === "invalid") {
    return (
      <ResetPasswordFlowShell onBack={handleBack}>
        <ResetLinkErrorContent
          status="invalid"
          onNavigate={() => router.push("/")}
        />
      </ResetPasswordFlowShell>
    );
  }

  if (linkStatus === "expired") {
    return (
      <ResetPasswordFlowShell onBack={handleBack}>
        <ResetLinkErrorContent
          status="expired"
          onNavigate={() => router.push("/signup")}
        />
      </ResetPasswordFlowShell>
    );
  }

  // Success screen
  if (isSuccess) {
    return (
      <ResetPasswordFlowShell onBack={handleBack}>
        <div className="flex flex-col items-center space-y-[clamp(1.5rem,4vw,2rem)] text-center">
          {/* Password Icon with Checkmark */}
          <div className="relative">
            <div className="flex h-[clamp(100px,25vw,140px)] w-[clamp(100px,25vw,140px)] items-center justify-center">
              <Image
                src={assetPath("/assets/Password.svg")}
                alt="Password reset"
                width={120}
                height={120}
                className="h-full w-full object-contain"
              />
            </div>
            {/* Checkmark Badge */}
            <div className="absolute bottom-[5%] right-[5%] flex h-[clamp(32px,8vw,40px)] w-[clamp(32px,8vw,40px)] items-center justify-center rounded-full border-[3px] border-white bg-[#4CAF50] shadow-md">
              <Check
                className="h-[clamp(16px,4vw,20px)] w-[clamp(16px,4vw,20px)] text-white"
                strokeWidth={3}
              />
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-[clamp(1.25rem,5vw,1.75rem)] font-medium text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]">
              Password reset successful.
            </h1>
            <p className="text-[clamp(1.25rem,5vw,1.75rem)] font-medium text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]">
              Redirecting...
            </p>
          </div>
        </div>
      </ResetPasswordFlowShell>
    );
  }

  // Reset password form
  return (
    <ResetPasswordFlowShell onBack={handleBack}>
      <h1 className="mb-[clamp(1.5rem,5vh,2rem)] text-center text-[clamp(1.25rem,5vw,1.75rem)] font-medium text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]">
        Reset password
      </h1>

      <div className="space-y-[clamp(1rem,3.5vh,1.5rem)]">
        {/* New Password */}
        <div className="space-y-2">
          <label
            htmlFor="newPassword"
            className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[var(--n0-text-primary)]"
          >
            New Password
          </label>
          <PasswordInput
            id="newPassword"
            value={newPassword}
            onChange={handleNewPasswordChange}
            placeholder="Enter new password"
            error={newPasswordError}
            className="h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)]"
          />

          {/* Password Error Message - for empty password */}
          {newPasswordError && newPasswordErrorMessage && (
            <div
              role="alert"
              className="mt-1 flex items-center gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] leading-snug text-[var(--n0-text-danger)]"
            >
              <OctagonAlert
                className="h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                strokeWidth={2}
                aria-hidden
              />
              <span>{newPasswordErrorMessage}</span>
            </div>
          )}

          {/* Password Requirements */}
          <PasswordRequirementsMessage
            requirements={passwordRequirements}
            showRequirements={
              (newPasswordError && !newPasswordErrorMessage) ||
              (newPassword?.length > 0 && !validatePassword(newPassword))
            }
            hasError={newPasswordError && !newPasswordErrorMessage}
            isEmpty={newPassword.length === 0}
            passwordValue={newPassword}
          />
        </div>

        {/* Confirm Password */}
        <div className="space-y-2">
          <label
            htmlFor="confirmPassword"
            className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[var(--n0-text-primary)]"
          >
            Confirm Password
          </label>
          <PasswordInput
            id="confirmPassword"
            value={confirmPassword}
            onChange={handleConfirmPasswordChange}
            placeholder="Re-enter new password"
            error={confirmPasswordError}
            className="h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)]"
          />

          {/* Confirm Password Error */}
          {confirmPasswordError && confirmPasswordErrorMessage && (
            <div
              role="alert"
              className="mt-1 flex items-center gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] leading-snug text-[var(--n0-text-danger)]"
            >
              <OctagonAlert
                className="h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                strokeWidth={2}
                aria-hidden
              />
              <span>{confirmPasswordErrorMessage}</span>
            </div>
          )}
        </div>

        {/* Reset Password Button */}
        <Button onClick={() => void handleResetPassword()} disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Resetting..." : "Reset Password"}
        </Button>
        {statusMessage ? (
          <p className="text-center text-[clamp(0.813rem,3vw,0.875rem)] text-[var(--n0-text-danger)]">
            {statusMessage}
          </p>
        ) : null}
      </div>
    </ResetPasswordFlowShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="n0-auth-shell h-dvh overflow-hidden md:p-4 lg:p-4">
          <div className="n0-auth-surface relative isolate h-full overflow-hidden md:rounded-[24px]">
            <main className="flex h-full flex-col items-center justify-start px-6 pb-10 pt-24 sm:px-8 md:justify-center md:px-10 md:py-24">
              <div className="w-full max-w-[420px] md:py-1">
                <div className="mt-10 flex justify-center md:mt-0">
                  <div className="animate-pulse text-[var(--n0-text-primary)]">
                    Loading...
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      }
    >
      <ResetPasswordClient />
    </Suspense>
  );
}
