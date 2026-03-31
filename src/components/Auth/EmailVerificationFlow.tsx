"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { assetPath } from "@/lib/assetPath";
import { Button } from "@/components/ui/button";
import { AUTH_ENDPOINTS } from "@/lib/api/endpoint";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { useUserStore } from "@/stores/user.store";
import { AuthLeftSider } from "@/components/Auth/AuthLeftSider";

const REDIRECT_DELAY_MS = 1800;
const POLL_INTERVAL_MS = 4000;

const isEmailVerifiedPayload = (payload: any) =>
  Boolean(payload?.email_confirmed_at || payload?.user_metadata?.email_verified);

export function EmailVerificationFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailFromStore = useUserStore((state) => state.email);
  const email = useMemo(
    () => searchParams.get("email") || emailFromStore || "",
    [emailFromStore, searchParams]
  );

  const [isVerified, setIsVerified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const handleBack = () => {
    if (window?.history?.length > 1) router.back();
    else router.push("/");
  };

  const goToVerifiedFlow = () => {
    if (isVerified) return;
    setIsVerified(true);
    setStatusMessage("");
    setTimeout(() => {
      router.replace("/on-boarding");
    }, REDIRECT_DELAY_MS);
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash?.replace("#", "");
    if (!hash) return;

    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    if (!accessToken) return;

    const refreshToken = params.get("refresh_token");
    const expiresInRaw = params.get("expires_in");
    const expiresIn = expiresInRaw ? Number(expiresInRaw) : null;

    sessionBoundary.auth.login({
      accessToken,
      refreshToken: refreshToken ?? null,
      tokenType: "email",
      expiresIn,
    });

    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let redirectTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const checkVerification = async () => {
      const accessToken = sessionBoundary.auth.getAccessToken();
      if (!accessToken || cancelled) return;

      try {
        const res = await fetch(AUTH_ENDPOINTS.user, {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
            Authorization: `Bearer ${accessToken}`,
          },
        });
        const payload = await res.json();
        if (!res.ok || cancelled) return;

        if (isEmailVerifiedPayload(payload)) {
          setIsVerified(true);
          setStatusMessage("");
          if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
          }
          redirectTimeoutId = setTimeout(() => {
            router.replace("/on-boarding");
          }, REDIRECT_DELAY_MS);
        }
      } catch {
        // Silent polling failure; next poll will retry.
      }
    };

    void checkVerification();
    intervalId = setInterval(() => {
      void checkVerification();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
      if (redirectTimeoutId) clearTimeout(redirectTimeoutId);
    };
  }, [router]);

  const handleResendEmail = async () => {
    if (isResending) return;
    if (!email) {
      setStatusMessage("Email is missing. Please sign up again.");
      return;
    }

    setIsResending(true);
    setStatusMessage("");
    try {
      const site = typeof window !== "undefined" ? window.location.origin : "";
      const emailRedirectTo = site ? `${site}/email-verification` : undefined;
      const res = await fetch(`${AUTH_ENDPOINTS.base}/resend`, {
        method: "POST",
        headers: {
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          type: "signup",
          email,
          options: emailRedirectTo ? { emailRedirectTo } : undefined,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((payload as any)?.message ?? "Unable to resend email.");
      }
      setStatusMessage("Verification email sent again.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Unable to resend email."
      );
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FFFFFF]">
      <div className="md:hidden fixed top-0 left-0 right-0 bg-transparent z-50 px-2 md:px-8 py-6 flex items-center gap-1 ">
        <button
          onClick={handleBack}
          className="p-2 md:hidden -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-6 w-6 text-[#192028]" />
        </button>

        <Link href="/" aria-label="Go to home page">
          <Image
            src={assetPath("/assets/YottaLogo.svg")}
            alt="Yotta logo"
            width={53.619}
            height={34.869}
            className="md:mt-8 md:ml-4 md:h-12 md:w-auto"
            loading="eager"
          />
        </Link>
      </div>

      <div className="hidden md:flex md:w-1/2 p-4">
        <AuthLeftSider />
      </div>

      <div className="flex-1 md:w-1/2 lg:w-2/5 flex items-center justify-center p-6 sm:p-8 md:p-12 lg:p-16 mt-16 md:mt-0">
        <div className="w-full max-w-[440px]">
          <div className="text-center space-y-[clamp(1.5rem,5vh,2rem)]">
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="w-[clamp(100px,25vw,140px)] h-[clamp(100px,25vw,140px)] flex items-center justify-center">
                  <Image
                    src={assetPath("/assets/EnvelopeSimple.svg")}
                    alt="Email"
                    width={120}
                    height={120}
                    className="w-full h-full object-contain"
                  />
                </div>
                {isVerified && (
                  <div className="absolute bottom-[5%] right-[5%] w-[clamp(32px,8vw,40px)] h-[clamp(32px,8vw,40px)] bg-[#4CAF50] rounded-full flex items-center justify-center border-[3px] border-white shadow-md">
                    <Check
                      className="w-[clamp(16px,4vw,20px)] h-[clamp(16px,4vw,20px)] text-white"
                      strokeWidth={3}
                    />
                  </div>
                )}
              </div>
            </div>

            {isVerified ? (
              <>
                <h1 className="text-[#192028] font-stackSans text-[clamp(20px,5vw,24px)] sm:text-[clamp(24px,5vw,28px)] leading-normal tracking-[-0.4px] font-medium">
                  Email verified.
                  <br />
                  Redirecting...
                </h1>
                <p className="text-[#6A6E72] text-[clamp(0.875rem,3.5vw,1rem)] px-4">
                  Email has been verified. You can now use N-Zero to build
                  websites from scratch.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-[#192028] font-stackSans text-[clamp(20px,5vw,24px)] sm:text-[clamp(24px,5vw,28px)] leading-normal tracking-[-0.4px] font-medium">
                  Verification Email Sent
                </h1>

                <p className="text-[#6A6E72] text-[clamp(0.875rem,3.5vw,1rem)] px-4">
                  A verification email has been sent to{" "}
                  <span className="font-medium text-[#192028]">
                    {email || "your email address"}
                  </span>
                  . Please check your email and follow the instructions to verify
                  your email address.
                </p>

                <div className="flex items-center justify-center gap-2 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                  <span>Didn&apos;t receive the email?</span>
                  <Button
                    variant="link"
                    className="h-auto p-0 text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028]"
                    onClick={handleResendEmail}
                    disabled={isResending}
                  >
                    {isResending ? "Resending..." : "Resend Email"}
                  </Button>
                  <button
                    type="button"
                    onClick={goToVerifiedFlow}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#D8DEE5] text-[#192028] hover:bg-[#F3F4F6] transition-colors"
                    aria-label="Continue to verified flow"
                    title="Continue"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </>
            )}

            {statusMessage && (
              <p className="text-[#6A6E72] text-[clamp(0.813rem,3vw,0.875rem)] px-4">
                {statusMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
