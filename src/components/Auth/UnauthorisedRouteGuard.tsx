"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
  const [canRender, setCanRender] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const enforceRouteAccess = async () => {
      const accessToken = sessionBoundary.auth.getAccessToken();
      if (!accessToken) {
        if (!cancelled) setCanRender(true);
        return;
      }

      // Always allow token-based verification links to be processed.
      const hasVerificationToken = Boolean(verificationToken);
      if (pathname === "/email-verification" && hasVerificationToken) {
        if (!cancelled) setCanRender(true);
        return;
      }

      try {
        const sessionRes = await auth.getSession();
        const session = sessionRes?.data?.session ?? null;
        if (!session?.userId) {
          sessionBoundary.auth.logout();
          if (!cancelled) setCanRender(true);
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
            if (!cancelled) setCanRender(true);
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
        if (!cancelled) setCanRender(true);
      }
    };

    void enforceRouteAccess();
    return () => {
      cancelled = true;
    };
  }, [pathname, router, verificationToken]);

  if (!canRender) {
    return null;
  }

  return <>{children}</>;
}
