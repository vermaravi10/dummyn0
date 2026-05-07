"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { auth } from "@/lib/auth/auth-service";
import {
  getSessionEmail,
  isSessionEmailVerified,
} from "@/lib/auth/email-verification";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { toAppError } from "@/lib/errors/app-error";

interface UnauthorisedRouteGuardProps {
  children: React.ReactNode;
}

export function UnauthorisedRouteGuard({
  children,
}: UnauthorisedRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const verificationToken = searchParams.get("token");
  const accessToken = sessionBoundary.auth.getAccessToken();
  const isAuthEntryRoute = pathname === "/login" || pathname === "/signup";
  const shouldHardRedirectAuthedEntry = Boolean(accessToken) && isAuthEntryRoute;

  useEffect(() => {
    if (!shouldHardRedirectAuthedEntry) return;
    window.location.replace("/");
  }, [shouldHardRedirectAuthedEntry]);

  useEffect(() => {
    let cancelled = false;

    const enforceRouteAccess = async () => {
      if (shouldHardRedirectAuthedEntry) {
        return;
      }
      if (!accessToken) {
        return;
      }

      // Always allow token-based verification links to be processed.
      const hasVerificationToken = Boolean(verificationToken);
      if (pathname === "/email-verification" && hasVerificationToken) {
        return;
      }

      try {
        const sessionRes = await auth.getSession();
        const session = sessionRes?.data?.session ?? null;
        if (!session?.userId) {
          sessionBoundary.auth.logout();
          return;
        }

        const verifiedUserId = sessionBoundary.auth.getEmailVerifiedUserId();
        const isLocallyVerifiedForUser =
          Boolean(verifiedUserId) && verifiedUserId === session.userId;
        const tokenType = sessionBoundary.auth.getTokenType()?.toLowerCase();
        const shouldEnforceEmailVerification = tokenType !== "oauth";
        const isVerified =
          !shouldEnforceEmailVerification ||
          isSessionEmailVerified(session) ||
          isLocallyVerifiedForUser;

        if (!isVerified) {
          if (pathname === "/email-verification") {
            return;
          }
          const email = getSessionEmail(session);
          router.replace(
            `/email-verification${email ? `?email=${encodeURIComponent(email)}` : ""}`,
          );
          return;
        }

        sessionBoundary.auth.markEmailVerifiedForUser(session.userId);
        const onboarding = await auth.getOnboardingCurrent().catch(() => null);
        const onboardingStatus = onboarding?.data?.session?.status;
        const needsOnboarding =
          onboardingStatus === "not_started" || onboardingStatus === "in_progress";
        router.replace(needsOnboarding ? "/on-boarding" : "/");
      } catch (error) {
        const normalized = toAppError(error, { scope: "auth" });
        const isExpiredSession =
          normalized.code === "auth_session_expired" ||
          normalized.code === "auth_unauthorized";
        if (isExpiredSession) {
          sessionBoundary.auth.logout();
        }
      }
    };

    void enforceRouteAccess();
    return () => {
      cancelled = true;
    };
  }, [
    accessToken,
    pathname,
    router,
    shouldHardRedirectAuthedEntry,
    verificationToken,
  ]);

  if (shouldHardRedirectAuthedEntry) {
    return (
      <div
        className="min-h-dvh w-full bg-[var(--n0-white)]"
        aria-label="Redirecting"
      />
    );
  }

  return <>{children}</>;
}
