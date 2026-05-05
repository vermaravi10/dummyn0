"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/auth/auth-service";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import {
  getSessionEmail,
  isSessionEmailVerified,
} from "@/lib/auth/email-verification";
import { toAppError } from "@/lib/errors/app-error";

interface AuthorizedRouteGuardProps {
  children: React.ReactNode;
}

export function AuthorizedRouteGuard({ children }: AuthorizedRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [canRender, setCanRender] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const enforceAccess = async () => {
      const accessToken = sessionBoundary.auth.getAccessToken();
      if (!accessToken) {
        router.replace("/login");
        return;
      }

      try {
        const sessionRes = await auth.getSession();
        const session = sessionRes?.data?.session ?? null;
        if (!session?.userId) {
          sessionBoundary.auth.logout();
          router.replace("/login");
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
          const email = getSessionEmail(session);
          router.replace(
            `/email-verification${email ? `?email=${encodeURIComponent(email)}` : ""}`,
          );
          return;
        }
        sessionBoundary.auth.markEmailVerifiedForUser(session.userId);

        let onboardingStatus: string | null = null;
        try {
          const onboarding = await auth.getOnboardingCurrent();
          onboardingStatus = onboarding?.data?.session?.status ?? null;
        } catch {
          // Keep route unchanged when onboarding status cannot be determined.
          onboardingStatus = null;
        }
        const needsOnboarding =
          onboardingStatus === "not_started" || onboardingStatus === "in_progress";
        const isOnboardingDone =
          onboardingStatus === "completed" || onboardingStatus === "skipped";
        const isOnboardingRoute = pathname === "/on-boarding";
        if (needsOnboarding && !isOnboardingRoute) {
          router.replace("/on-boarding");
          return;
        }
        if (isOnboardingDone && isOnboardingRoute) {
          router.replace("/");
          return;
        }

        if (!cancelled) {
          setCanRender(true);
        }
      } catch (error) {
        const normalized = toAppError(error, { scope: "auth" });
        const isExpiredSession =
          normalized.code === "auth_session_expired" ||
          normalized.code === "auth_unauthorized";
        if (isExpiredSession) {
          sessionBoundary.auth.logout();
          router.replace("/login");
          return;
        }
        if (!cancelled) {
          setCanRender(true);
        }
      }
    };

    void enforceAccess();
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  if (!canRender) {
    return null;
  }

  return <>{children}</>;
}
