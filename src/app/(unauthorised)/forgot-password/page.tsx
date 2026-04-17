"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import Link from "next/link";
import { assetPath } from "@/lib/assetPath";
import { ArrowLeft, Check, OctagonAlert } from "lucide-react";
import { validateEmail } from "@/lib/validation";
import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const router = useRouter();
  const unregisteredEmailError =
    "You haven't created an account with this email ID. Please use registered Email ID";

  const handleBack = () => {
    if (window?.history?.length > 1) router.back();
    else router.push("/");
  };

  // Dummy registered email for validation
  const REGISTERED_EMAIL = "rverma@yotta.com";

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setEmailError(false);
    setEmailErrorMessage("");
  };

  const handleSendResetLink = () => {
    // Check if email is empty
    if (!email.trim()) {
      setEmailError(true);
      setEmailErrorMessage("Please enter an email ID");
      return;
    }

    // Validate email format
    if (!validateEmail(email)) {
      setEmailError(true);
      setEmailErrorMessage("Please enter a valid email ID");
      return;
    }

    // Check if email is registered (dummy check)
    if (email.toLowerCase() !== REGISTERED_EMAIL.toLowerCase()) {
      setEmailError(true);
      setEmailErrorMessage(unregisteredEmailError);
      return;
    }

    // Success - show email sent screen
    setEmailSent(true);
    setEmailError(false);
    setEmailErrorMessage("");
  };

  const handleResendEmail = () => {
    handleSendResetLink();
  };

  return (
    <div className="n0-auth-shell h-dvh overflow-hidden md:p-4 lg:p-4">
      <div className="n0-auth-surface relative isolate h-full overflow-hidden md:rounded-[24px]">
        <header className="pointer-events-auto absolute left-0 top-0 z-20 flex items-center gap-3 px-6 pt-12 sm:px-8 md:px-10">
          <button
            type="button"
            onClick={handleBack}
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
            <div className="mt-10 md:mt-0">
          {!emailSent ? (
            <>
              <h1 className="mb-[clamp(0.75rem,3vh,1rem)] text-center text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[var(--n0-text-primary)] [font-family:var(--font-family-base)] sm:text-[clamp(24px,5vw,28px)]">
                <span className="font-medium">Reset password</span>
              </h1>

              {/* Subtitle */}
              <p className="mb-[clamp(1.5rem,5vh,2rem)] px-4 text-center text-[clamp(0.875rem,3.5vw,1rem)] text-[var(--n0-text-secondary)]">
                Enter your email address and {"we'll"} send you a link to reset
                your password.
              </p>

              {/* Form */}
              <div className="space-y-[clamp(1rem,3.5vh,1.25rem)]">
                <div className="space-y-2">
                  <label
                    htmlFor="email"
                    className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[var(--n0-text-primary)]"
                  >
                    Email ID
                  </label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={handleEmailChange}
                    placeholder="Enter your email"
                    className={`h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)] ${
                      emailError
                        ? "border-red-500 focus-visible:ring-red-500"
                        : "border-[var(--n0-border-secondary)]"
                    }`}
                  />
                  {emailError && emailErrorMessage && (
                    <div
                      role="alert"
                      className="mt-1 flex items-start gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] leading-snug text-[var(--n0-text-danger)]"
                    >
                      <OctagonAlert
                        className="h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span>
                        {emailErrorMessage}
                        {emailErrorMessage === unregisteredEmailError && (
                          <>
                            {" "}
                            <button
                              type="button"
                              onClick={() => router.push("/signup")}
                              className="font-semibold text-[var(--n0-text-primary)] underline decoration-[var(--n0-text-primary)] underline-offset-2"
                            >
                              Create account
                            </button>
                          </>
                        )}
                      </span>
                    </div>
                  )}
                </div>

                <Button
                  variant="primary"
                  size="default"
                  onClick={handleSendResetLink}
                  className="w-full"
                >
                  Send reset link
                </Button>
              </div>
            </>
          ) : (
            <>
              {/* Success Screen */}
              <div className="space-y-[clamp(1.5rem,5vh,2rem)] text-center">
                {/* Email Icon with Checkmark */}
                <div className="mb-6 flex justify-center">
                  <div className="relative">
                    <div className="flex h-[clamp(100px,25vw,140px)] w-[clamp(100px,25vw,140px)] items-center justify-center">
                      <Image
                        src={assetPath("/assets/EnvelopeSimple.svg")}
                        alt="Email sent"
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
                </div>

                {/* Title */}
                <h1 className="text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[var(--n0-text-primary)] [font-family:var(--font-family-base)] sm:text-[clamp(24px,5vw,28px)]">
                  Email sent
                </h1>

                {/* Message */}
                <div className="space-y-6 px-1">
                  <p
                    className="text-center text-[clamp(0.875rem,3.5vw,1rem)] font-normal leading-relaxed tracking-normal text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]"
                  >
                    {"We've"} sent a password reset link to{" "}
                    <span className="break-all font-medium">
                      {email.trim()}
                    </span>
                    . Please check your email.
                  </p>

                  <p
                    className="text-center text-[clamp(0.875rem,3.5vw,1rem)] font-normal leading-relaxed tracking-normal text-[var(--n0-text-primary)] [font-family:var(--font-family-base)]"
                  >
                    {"Didn't"} receive Email?{" "}
                    <button
                      type="button"
                      onClick={handleResendEmail}
                      className="font-semibold text-[var(--n0-text-primary)] underline decoration-[var(--n0-text-primary)] underline-offset-2 transition-opacity hover:opacity-80"
                    >
                      Resend Email
                    </button>
                  </p>
                </div>
              </div>
            </>
          )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
