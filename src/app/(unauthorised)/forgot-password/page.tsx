"use client";

import { useState } from "react";
import { AuthLeftSider } from "@/components/Auth/AuthLeftSider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { validateEmail } from "@/lib/validation";
import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const router = useRouter();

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
      setEmailErrorMessage(
        "You haven't created an account with this email ID. Please use registered Email ID"
      );
      return;
    }

    // Success - show email sent screen
    setEmailSent(true);
    setEmailError(false);
    setEmailErrorMessage("");
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--n0-white)]">
      {/* Mobile Navbar - Only visible on mobile */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-transparent z-50 px-2 md:px-8 py-6 flex items-center gap-1 ">
        <button
          onClick={handleBack}
          className="p-2 md:hidden -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-6 w-6 text-[var(--n0-text-primary)]" />
        </button>

        <Image
          src={assetPath("/assets/YottaLogo.svg")}
          alt="Yotta logo"
          width={53.619}
          height={34.869}
          className="md:mt-8 md:ml-4 md:h-12 md:w-auto"
          loading="eager"
        />
      </div>

      {/* Left Section - AuthLeftSider (Hidden on mobile) */}
      <div className="hidden md:flex md:w-1/2  p-4">
        <AuthLeftSider />
      </div>

      {/* Right Section - Forgot Password Form */}
      <div className="flex-1 md:w-1/2 lg:w-2/5 flex items-center  justify-center p-6 sm:p-8 md:p-12 lg:p-16  md:mt-0">
        <div className="w-full max-w-[440px]">
          {!emailSent ? (
            <>
              <h1 className="text-[var(--n0-text-primary)] text-center font-[var(--font-family-base)] text-[clamp(20px,5vw,24px)] sm:text-[clamp(24px,5vw,28px)] leading-normal tracking-[-0.4px] mb-[clamp(0.75rem,3vh,1rem)]">
                <span className="font-medium">Reset password</span>
              </h1>

              {/* Subtitle */}
              <p className="text-center text-[var(--n0-text-secondary)] text-[clamp(0.875rem,3.5vw,1rem)] mb-[clamp(1.5rem,5vh,2rem)] px-4">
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
                    <p className="text-[clamp(0.688rem,2.5vw,0.75rem)] text-red-500 mt-1">
                      {emailErrorMessage}
                    </p>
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
              <div className="text-center space-y-[clamp(1.5rem,5vh,2rem)]">
                {/* Email Icon with Checkmark */}
                <div className="flex justify-center mb-6">
                  <div className="relative">
                    <div className="w-[clamp(100px,25vw,140px)] h-[clamp(100px,25vw,140px)] flex items-center justify-center">
                      <Image
                        src={assetPath("/assets/EnvelopeSimple.svg")}
                        alt="Email sent"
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
                </div>

                {/* Title */}
                <h1 className="text-[var(--n0-text-primary)] font-[var(--font-family-base)] text-[clamp(20px,5vw,24px)] sm:text-[clamp(24px,5vw,28px)] leading-normal tracking-[-0.4px] font-medium">
                  Email sent
                </h1>

                {/* Message */}
                <p className="text-[var(--n0-text-secondary)] text-[clamp(0.875rem,3.5vw,1rem)] px-4">
                  {"We've"} sent you a link to reset your password. Please check
                  your email.
                </p>

                {/* Back to Login Link */}
                <Link
                  href="/login"
                  className="inline-block text-[clamp(0.875rem,3.5vw,1rem)] text-[#0066FF] hover:underline font-medium"
                >
                  Back to Log in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

