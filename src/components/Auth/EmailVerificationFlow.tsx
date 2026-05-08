"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";
import { assetPath } from "@/lib/assetPath";
import { Button } from "@/components/ui/button";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { useUserStore } from "@/stores/user.store";
import { auth } from "@/lib/auth/auth-service";
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";
import { ApiError } from "@/lib/api/client";
import { resolveAuthApiBaseUrl } from "@/lib/api/base-url";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import { isEmailVerifiedPayload } from "@/lib/auth/email-verification";
import {
  tryClassifyAuthLinkFailure,
  type AuthLinkStatus,
} from "@/lib/auth/link-status";

const REDIRECT_DELAY_MS = 1800;
const POLL_INTERVAL_MS = 30000;
const MAX_POLL_ATTEMPTS = 20;
const AUTH_API_BASE_URL = resolveAuthApiBaseUrl();
const verificationConfirmRequests = new Map<string, Promise<unknown>>();

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const extractTokens = (
  payload: unknown,
): { accessToken: string | null; refreshToken: string | null } => {
  if (!isRecord(payload)) {
    return { accessToken: null, refreshToken: null };
  }
  const data = isRecord(payload.data) ? payload.data : payload;
  const session = isRecord(data.session) ? data.session : null;
  const tokenBucket = isRecord(data.tokens)
    ? data.tokens
    : isRecord(session?.tokens)
      ? session.tokens
      : session ?? data;
  const accessToken =
    (typeof tokenBucket.accessToken === "string" && tokenBucket.accessToken) ||
    (typeof tokenBucket.access_token === "string" &&
      tokenBucket.access_token) ||
    null;
  const refreshToken =
    (typeof tokenBucket.refreshToken === "string" &&
      tokenBucket.refreshToken) ||
    (typeof tokenBucket.refresh_token === "string" &&
      tokenBucket.refresh_token) ||
    null;
  return { accessToken, refreshToken };
};

const extractUserId = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;
  const data = isRecord(payload.data) ? payload.data : payload;
  const session = isRecord(data.session) ? data.session : null;
  const user = isRecord(data.user) ? data.user : null;
  const userId =
    (typeof session?.userId === "string" && session.userId) ||
    (typeof session?.user_id === "string" && session.user_id) ||
    (typeof user?.id === "string" && user.id) ||
    (typeof user?.userId === "string" && user.userId) ||
    (typeof user?.user_id === "string" && user.user_id) ||
    (typeof data.userId === "string" && data.userId) ||
    (typeof data.user_id === "string" && data.user_id) ||
    "";
  return userId.trim() || null;
};

const decodeJwtPayload = (token: string): Record<string, unknown> | null => {
  try {
    const compactToken = token.replace(/^Bearer\s+/i, "").trim();
    const [, payloadPart] = compactToken.split(".");
    if (!payloadPart) return null;
    const normalized = payloadPart
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(payloadPart.length / 4) * 4, "=");
    return JSON.parse(atob(normalized)) as Record<string, unknown>;
  } catch {
    return null;
  }
};

const extractUserIdFromJwt = (token: string): string | null => {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const userId =
    (typeof payload.sub === "string" && payload.sub) ||
    (typeof payload.user_id === "string" && payload.user_id) ||
    "";
  return userId.trim() || null;
};

const extractEmailFromJwt = (token: string): string | null => {
  const payload = decodeJwtPayload(token);
  if (!payload) return null;
  const email = typeof payload.email === "string" ? payload.email : "";
  return email.trim() || null;
};

const extractUsedLinkMessage = (error: unknown): string | null => {
  const normalized = toAppError(error, { scope: "auth" });
  const details = normalized.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return null;
  }

  const errors = (details as Record<string, unknown>).errors;
  const message = (details as Record<string, unknown>).message;
  if (
    typeof errors === "string" &&
    errors.toLowerCase().trim() === "used" &&
    typeof message === "string" &&
    message.trim().length > 0
  ) {
    return message.trim();
  }
  return null;
};

const requestEmailVerificationConfirm = async (
  verificationToken: string,
): Promise<unknown> => {
  const existingRequest = verificationConfirmRequests.get(verificationToken);
  if (existingRequest) {
    return existingRequest;
  }

  const request = fetch(
    `${AUTH_API_BASE_URL}${NEST_ENDPOINTS.auth.emailVerificationConfirm}?token=${encodeURIComponent(
      verificationToken,
    )}`,
    { method: "GET" },
  )
    .then(async (response) => {
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new ApiError(
          response.status,
          (payload as any)?.message ?? "Unable to verify email link.",
          payload,
        );
      }
      return payload;
    })
    .finally(() => {
      verificationConfirmRequests.delete(verificationToken);
    });

  verificationConfirmRequests.set(verificationToken, request);
  return request;
};

export function EmailVerificationFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const verificationToken = searchParams.get("token");
  const emailFromStore = useUserStore((state) => state.email);
  const emailFromToken = useMemo(
    () => (verificationToken ? extractEmailFromJwt(verificationToken) : null),
    [verificationToken],
  );
  const email = useMemo(
    () =>
      searchParams.get("email") || emailFromToken || emailFromStore || "",
    [emailFromStore, emailFromToken, searchParams],
  );

  const [isVerified, setIsVerified] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [isConfirming, setIsConfirming] = useState(Boolean(verificationToken));
  const [isCheckingLink, setIsCheckingLink] = useState(Boolean(verificationToken));
  const [statusMessage, setStatusMessage] = useState("");
  const [linkStatus, setLinkStatus] = useState<AuthLinkStatus | null>(null);
  const [usedLinkMessage, setUsedLinkMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const enforceLoggedOutVerificationRedirect = () => {
      const accessToken = sessionBoundary.auth.getAccessToken();
      // Logged-out users reopening /email-verification from browser Forward
      // should be sent to a safe auth entry page unless a token link is present.
      if (!accessToken && !verificationToken) {
        window.location.replace("/login");
      }
    };

    enforceLoggedOutVerificationRedirect();
    window.addEventListener("pageshow", enforceLoggedOutVerificationRedirect);
    return () =>
      window.removeEventListener("pageshow", enforceLoggedOutVerificationRedirect);
  }, [verificationToken]);

  const handleLogoClick = () => {
    sessionBoundary.auth.logout();
    router.push("/");
  };
  const handleAuthExpiry = (error: unknown) => {
    const normalized = toAppError(error, { scope: "auth" });
    const isExpiredSession =
      normalized.code === "auth_session_expired" ||
      normalized.code === "auth_unauthorized";
    if (!isExpiredSession) return false;
    sessionBoundary.auth.logout();
    setStatusMessage(appErrorMessage(normalized, { scope: "auth" }));
    router.replace("/login");
    return true;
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
      window.location.pathname + window.location.search,
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const state =
      window.history.state && typeof window.history.state === "object"
        ? (window.history.state as Record<string, unknown>)
        : {};

    // Add one guard entry so the first browser-back stays interceptable here.
    window.history.pushState(
      { ...state, __n0EmailVerificationBackGuard: true },
      "",
      currentUrl,
    );

    const handlePopState = () => {
      sessionBoundary.auth.logout();
      window.location.replace("/");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (!verificationToken) return;

    let isCancelled = false;
    const confirmVerification = async () => {
      setIsConfirming(true);
      setIsCheckingLink(true);
      setStatusMessage("");
      setLinkStatus(null);
      setUsedLinkMessage(null);
      try {
        const payload = await requestEmailVerificationConfirm(verificationToken);

        const { accessToken, refreshToken } = extractTokens(payload);
        const payloadUserId = extractUserId(payload);
        if (accessToken) {
          sessionBoundary.auth.login({
            accessToken,
            refreshToken,
            tokenType: "email",
          });
          const userId = payloadUserId ?? extractUserIdFromJwt(accessToken);
          if (userId) {
            sessionBoundary.auth.markEmailVerifiedForUser(userId);
          }
        }

        if (!isCancelled) {
          setIsVerified(true);
          setLinkStatus("valid");
          setUsedLinkMessage(null);
          const onboarding = await auth
            .getOnboardingCurrent()
            .catch(() => null);
          const onboardingStatus = onboarding?.data?.session?.status;
          const isOnboardingDone =
            onboardingStatus === "completed" || onboardingStatus === "skipped";
          setTimeout(() => {
            router.replace(isOnboardingDone ? "/" : "/on-boarding");
          }, REDIRECT_DELAY_MS);
        }
      } catch (error) {
        if (handleAuthExpiry(error)) return;
        if (!isCancelled) {
          const classified = tryClassifyAuthLinkFailure(
            error,
            verificationToken,
          );
          if (classified) {
            setLinkStatus(classified);
            setUsedLinkMessage(extractUsedLinkMessage(error));
            setStatusMessage("");
          } else {
            setStatusMessage(
              error instanceof Error
                ? error.message
                : "Unable to verify email link.",
            );
          }
        }
      } finally {
        if (!isCancelled) {
          setIsConfirming(false);
          setIsCheckingLink(false);
        }
      }
    };

    void confirmVerification();
    return () => {
      isCancelled = true;
    };
  }, [verificationToken]);

  useEffect(() => {
    if (verificationToken) return;
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    let redirectTimeoutId: ReturnType<typeof setTimeout> | null = null;
    let isChecking = false;
    let attempts = 0;

    const checkVerification = async () => {
      const accessToken = sessionBoundary.auth.getAccessToken();
      if (!accessToken || cancelled || isChecking) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      if (attempts >= MAX_POLL_ATTEMPTS) {
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
        return;
      }

      isChecking = true;
      attempts += 1;
      try {
        const sessionRes = await auth.getSession();
        const profile = sessionRes?.data?.session?.profile;
        if (cancelled) return;

        if (isEmailVerifiedPayload(profile)) {
          const userId = sessionRes?.data?.session?.userId;
          if (typeof userId === "string" && userId.trim()) {
            sessionBoundary.auth.markEmailVerifiedForUser(userId);
          }
          setIsVerified(true);
          setStatusMessage("");
          if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
          }
          const onboarding = await auth
            .getOnboardingCurrent()
            .catch(() => null);
          if (cancelled) return;
          const onboardingStatus = onboarding?.data?.session?.status;
          const isOnboardingDone =
            onboardingStatus === "completed" || onboardingStatus === "skipped";
          redirectTimeoutId = setTimeout(() => {
            router.replace(isOnboardingDone ? "/" : "/on-boarding");
          }, REDIRECT_DELAY_MS);
        }
      } catch (error) {
        if (handleAuthExpiry(error)) {
          if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
          }
          return;
        }
        // Silent polling failure; next poll will retry.
      } finally {
        isChecking = false;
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
  }, [verificationToken]);

  const handleResendEmail = async () => {
    if (isResending) return;
    if (!email) {
      setStatusMessage("Email is missing. Please sign up again.");
      return;
    }

    setIsResending(true);
    setStatusMessage("");
    try {
      const res = await fetch(
        `${AUTH_API_BASE_URL}${NEST_ENDPOINTS.auth.emailVerificationResend}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
          }),
        },
      );
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error((payload as any)?.message ?? "Unable to resend email.");
      }
      setLinkStatus(null);
      setUsedLinkMessage(null);
      setStatusMessage("Verification email sent again.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Unable to resend email.",
      );
    } finally {
      setIsResending(false);
    }
  };

  const isLinkError = linkStatus === "expired" || linkStatus === "invalid";
  const showTokenLoader =
    Boolean(verificationToken) && isCheckingLink && !isVerified && !isLinkError;

  return (
    <div className="n0-auth-shell h-dvh overflow-hidden md:p-4 lg:p-4">
      <div className="n0-auth-surface relative isolate h-full overflow-hidden md:rounded-[24px]">
        <header className="absolute left-0 top-0 z-20 flex items-center px-6 pt-12 sm:px-8 md:px-10 [@media(max-height:820px)]:pt-8">
          <button
            type="button"
            onClick={handleLogoClick}
            className="inline-flex"
            aria-label="Go to landing page"
          >
            <Image
              src={assetPath("/assets/YottaLogo.svg")}
              alt="N-zero logo"
              width={70}
              height={30}
              className="h-auto w-[72px]"
              loading="eager"
            />
          </button>
        </header>

        <main className="flex h-full w-full flex-col items-center px-6 pb-10 pt-24 sm:px-8 md:px-10 md:py-20 [@media(max-height:820px)]:pb-4 [@media(max-height:820px)]:pt-16 [@media(max-height:820px)]:md:py-10">
          <div className="flex w-full max-w-[440px] flex-1 flex-col">
            <div className="mt-10 flex flex-1 flex-col justify-start text-center md:mt-0 md:justify-center">
              <div className="space-y-[clamp(1rem,4vh,1.5rem)]">
                {!isLinkError && !showTokenLoader && (
                  <div className="mb-6 flex justify-center">
                    <div className="relative">
                      <div className="flex h-[clamp(100px,25vw,140px)] w-[clamp(100px,25vw,140px)] items-center justify-center">
                        <Image
                          src={assetPath("/assets/EnvelopeSimple.svg")}
                          alt="Email"
                          width={120}
                          height={120}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      {isVerified && (
                        <div className="absolute bottom-[5%] right-[5%] flex h-[clamp(32px,8vw,40px)] w-[clamp(32px,8vw,40px)] items-center justify-center rounded-full border-[3px] border-white bg-[#4CAF50] shadow-md">
                          <Check
                            className="h-[clamp(16px,4vw,20px)] w-[clamp(16px,4vw,20px)] text-white"
                            strokeWidth={3}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {showTokenLoader ? (
                  <div className="flex flex-col items-center gap-4 py-4">
                    <div className="flex items-center gap-2" aria-hidden="true">
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#192028] [animation-delay:-0.2s]" />
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#192028] [animation-delay:-0.1s]" />
                      <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-[#192028]" />
                    </div>
                    <h1 className="font-stackSans text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[#192028] sm:text-[clamp(24px,5vw,28px)]">
                      Checking your link...
                    </h1>
                    <p className="px-4 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                      Please wait while we validate your email verification link.
                    </p>
                  </div>
                ) : isLinkError ? (
                  <>
                    <h1 className="font-stackSans text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[#192028] sm:text-[clamp(24px,5vw,28px)]">
                      {linkStatus === "expired" ? "Link expired" : "Invalid link"}
                    </h1>
                    <p className="px-4 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                      {linkStatus === "expired"
                        ? "Your link has been expired, Please retry action"
                        : usedLinkMessage ||
                          "This link isn't valid. Request a new one to continue."}
                    </p>
                    <div className="flex justify-center pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        size="lg"
                        className="h-10 min-w-[150px] rounded-[999px] px-6 text-[13px] font-medium text-white [font-family:var(--font-family-base)]"
                        onClick={handleResendEmail}
                        disabled={isResending || !email}
                      >
                        {isResending ? "Sending..." : "Send me a new link"}
                      </Button>
                    </div>
                  </>
                ) : isVerified ? (
                  <>
                    <h1 className="font-stackSans text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[#192028] sm:text-[clamp(24px,5vw,28px)]">
                      Email verified. Redirecting...
                    </h1>
                    <p className="px-4 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                      Email has been verified. You can now use N-Zero to build
                      websites from scratch.
                    </p>
                  </>
                ) : (
                  <>
                    <h1 className="font-stackSans text-[clamp(20px,5vw,24px)] font-medium leading-normal tracking-[-0.4px] text-[#192028] sm:text-[clamp(24px,5vw,28px)]">
                      {isConfirming ? "Checking your link..." : "Verification Email Sent"}
                    </h1>

                    <p className="px-4 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                      {isConfirming ? (
                        "Please wait while we confirm your email verification token."
                      ) : (
                        <>
                          A verification email has been sent to{" "}
                          <span className="font-medium text-[#192028]">
                            {email || "your email address"}
                          </span>
                          . Please check your email and follow the instructions
                          to verify your email address.
                        </>
                      )}
                    </p>

                    <div className="flex items-center justify-center gap-2 text-[clamp(0.875rem,3.5vw,1rem)] text-[#6A6E72]">
                      <span>Didn&apos;t receive the email?</span>
                      <Button
                        variant="link"
                        className="h-auto p-0 text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028]"
                        onClick={handleResendEmail}
                        disabled={isResending || isConfirming}
                      >
                        {isResending ? "Resending..." : "Resend Email"}
                      </Button>
                    </div>
                  </>
                )}

                {statusMessage && (
                  <p className="px-4 text-[clamp(0.813rem,3vw,0.875rem)] text-[#6A6E72]">
                    {statusMessage}
                  </p>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
