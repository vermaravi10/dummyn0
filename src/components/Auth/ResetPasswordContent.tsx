"use client";

import { PasswordRequirementsMessage } from "@/components/Auth/PasswordRequirements";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { getPasswordRequirements, validatePassword } from "@/lib/validation";
import { Check, OctagonAlert } from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function ResetPasswordPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPasswordError, setNewPasswordError] = useState(false);
  const [newPasswordErrorMessage, setNewPasswordErrorMessage] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState(false);
  const [confirmPasswordErrorMessage, setConfirmPasswordErrorMessage] =
    useState("");
  const [isSuccess, setIsSuccess] = useState(false);

  // Dummy valid token for testing
  const VALID_TOKEN = "123";

  useEffect(() => {
    // Get token from URL query params
    const tokenParam = searchParams.get("token");

    // Validate token (dummy validation)
    if (tokenParam === VALID_TOKEN) {
      setIsValidToken(true);
    } else {
      setIsValidToken(false);
    }
  }, [searchParams]);

  const passwordRequirements = getPasswordRequirements(newPassword);

  const handleNewPasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewPassword(e.target.value);
    setNewPasswordError(false);
    setNewPasswordErrorMessage("");
  };

  const handleConfirmPasswordChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setConfirmPassword(e.target.value);
    setConfirmPasswordError(false);
    setConfirmPasswordErrorMessage("");
  };

  const handleResetPassword = () => {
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
  };

  // Loading state
  if (isValidToken === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#E8ECF0]">
        <div className="animate-pulse text-[var(--n0-text-primary)]">Loading...</div>
      </div>
    );
  }

  // Invalid token screen
  if (!isValidToken) {
    return (
      <div className="min-h-screen bg-[#eae8f0]">
        {/* Content */}
        <div className="min-h-screen flex items-center justify-center p-4 ">
          <div className="w-full max-w-[min(90vw,520px)] bg-white rounded-[clamp(1rem,3vw,1.5rem)] shadow-lg p-[clamp(2rem,6vw,3rem)] flex flex-col items-center text-center space-y-[clamp(1.5rem,4vw,2rem)]">
            <h1 className="text-[var(--n0-text-primary)] font-[var(--font-family-base)] text-[clamp(1.25rem,5vw,1.75rem)] font-medium">
              Invalid link
            </h1>
            <p className="text-[var(--n0-text-secondary)] text-[clamp(0.875rem,3.5vw,1rem)]">
              Your link has been expired, please reset password again
            </p>
            <Button
              variant="primary"
              size="default"
              className="w-full"
              onClick={() => router.push("/login")}
            >
              Back to Log in
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Success screen
  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#E8ECF0]">
        {/* Content */}
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="w-full max-w-[min(90vw,520px)] bg-white rounded-[clamp(1rem,3vw,1.5rem)] shadow-lg p-[clamp(2rem,6vw,3rem)] flex flex-col items-center text-center space-y-[clamp(1.5rem,4vw,2rem)]">
            {/* Password Icon with Checkmark */}
            <div className="relative">
              <div className="w-[clamp(100px,25vw,140px)] h-[clamp(100px,25vw,140px)] flex items-center justify-center">
                <Image
                  src="/assets/Password.svg"
                  alt="Password reset"
                  width={120}
                  height={120}
                  className="w-full h-full object-contain"
                />
              </div>
              {/* Checkmark Badge */}
              <div className="absolute bottom-[5%] right-[5%] w-[clamp(32px,8vw,40px)] h-[clamp(32px,8vw,40px)] bg-[#4CAF50] rounded-full flex items-center justify-center border-[3px] border-white shadow-md">
                <Check
                  className="w-[clamp(16px,4vw,20px)] h-[clamp(16px,4vw,20px)] text-white"
                  strokeWidth={3}
                />
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-[var(--n0-text-primary)] font-[var(--font-family-base)] text-[clamp(1.25rem,5vw,1.75rem)] font-medium">
                Password reset successful.
              </h1>
              <p className="text-[var(--n0-text-primary)] font-[var(--font-family-base)] text-[clamp(1.25rem,5vw,1.75rem)] font-medium">
                Redirecting...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Reset password form
  return (
    <div className="min-h-screen bg-[#E8ECF0]">
      {/* Content */}
      <div className="min-h-screen flex items-center justify-center p-4 ">
        <div className="w-full max-w-[min(90vw,520px)] bg-white rounded-[clamp(1rem,3vw,1.5rem)] shadow-lg p-[clamp(2rem,6vw,3rem)]">
          <h1 className="text-[var(--n0-text-primary)] text-center font-[var(--font-family-base)] text-[clamp(1.25rem,5vw,1.75rem)] font-medium mb-[clamp(1.5rem,5vh,2rem)]">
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
                  className="mt-1 flex items-center gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] text-[var(--n0-text-danger)]"
                >
                  <OctagonAlert className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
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
                  className="mt-1 flex items-center gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] text-[var(--n0-text-danger)]"
                >
                  <OctagonAlert className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                  <span>{confirmPasswordErrorMessage}</span>
                </div>
              )}
            </div>

            {/* Reset Password Button */}
            <Button onClick={handleResetPassword} className="w-full">
              Reset Password
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

