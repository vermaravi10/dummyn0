"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { OctagonAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth/auth-service";
import { appErrorMessage } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { AuthResolverLoader } from "@/components/Auth/AuthResolverLoader";
import { HomeBackground } from "@/components/Home/HomeBackground";
import { assetPath } from "@/lib/assetPath";

/**
 * Minimal, non-interactive decorative clone of the landing-page Header for the
 * callback screen. We intentionally do NOT mount the real `<Header />` here
 * because it triggers workspace loading, auth listeners, and modal state —
 * all unnecessary (and potentially disruptive) while the OAuth code exchange
 * is in flight. A static, faded silhouette preserves visual continuity with
 * `/` without any side effects. Fully hidden from assistive tech.
 */
function CallbackHeaderSilhouette() {
  const navItems = ["Solutions", "Pricing", "Enterprise", "Community"];
  return (
    <header
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-10 grid w-full grid-cols-[1fr_auto_1fr] items-center px-[60px] py-5 opacity-50 max-md:grid-cols-[auto_1fr_auto] max-md:px-5 max-md:py-4"
    >
      <Image
        src={assetPath("/assets/YottaLogo.svg")}
        width={53.619}
        height={34.869}
        alt=""
        loading="eager"
        className="justify-self-start"
      />

      <div className="hidden items-center gap-0.5 rounded-full bg-[var(--home-pill-bg)] px-1.5 py-1 shadow-[var(--home-pill-shadow)] backdrop-blur-md md:flex">
        {navItems.map((label) => (
          <span
            key={label}
            className="px-4 py-2 text-sm font-medium text-[var(--n0-text-secondary)]"
          >
            {label}
          </span>
        ))}
      </div>

      <div className="hidden items-center gap-3 justify-self-end md:flex">
        <span className="inline-flex h-10 items-center rounded-full border border-[var(--n0-border-primary)] bg-white px-5 text-sm font-medium text-[var(--n0-text-primary)]">
          Log In
        </span>
        <span className="inline-flex h-10 items-center rounded-full bg-[#0E1C29] px-5 text-sm font-medium text-white">
          Get Started
        </span>
      </div>
    </header>
  );
}

/**
 * Render the same visual shell the landing page uses (HomeBackground +
 * a faded header silhouette) with the AuthResolverLoader on top. This keeps
 * the OAuth callback visually continuous with `/` — when router.replace("/")
 * runs after the exchange succeeds, HeroSection continues to show the same
 * AuthResolverLoader while its onboarding check runs, so the user never sees
 * a route swap or a white "connecting" screen between the provider redirect
 * and the home page.
 */
function OAuthCallbackLoadingState() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-background">
      <HomeBackground />
      <CallbackHeaderSilhouette />
      <AuthResolverLoader
        title="Signing you in"
        subtitle="Getting your workspace ready..."
      />
    </main>
  );
}

function OAuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = useMemo(() => searchParams.get("code") ?? "", [searchParams]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Warm up both possible destinations while the backend code exchange is
    // in flight so router.replace below is effectively instant.
    router.prefetch("/");
    router.prefetch("/on-boarding");

    const runExchange = async () => {
      if (!code) {
        if (isMounted) setError("Missing authorization code.");
        return;
      }

      try {
        await auth.oauthExchange(code);
        sessionBoundary.auth.setAuthFlow("login");
        const onboarding = await auth.getOnboardingCurrent();
        const onboardingStatus = onboarding?.data?.session?.status;
        const needsOnboarding =
          onboardingStatus === "not_started" || onboardingStatus === "in_progress";
        router.replace(needsOnboarding ? "/on-boarding" : "/");
      } catch (err) {
        if (!isMounted) return;
        setError(appErrorMessage(err, { scope: "auth" }));
      }
    };

    void runExchange();

    return () => {
      isMounted = false;
    };
  }, [code, router]);

  if (!error) {
    return <OAuthCallbackLoadingState />;
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-background px-6">
      <HomeBackground />
      <CallbackHeaderSilhouette />
      <div className="relative w-full max-w-md rounded-2xl border border-[var(--n0-border-primary)] bg-white p-6 text-center shadow-[0_24px_60px_rgba(15,17,21,0.12)]">
        <div className="mb-2 flex items-center justify-center">
          <OctagonAlert className="h-6 w-6 text-[var(--n0-text-danger)]" />
        </div>
        <h1 className="text-lg font-semibold text-[var(--n0-text-primary)]">
          Unable to complete sign in
        </h1>
        <p className="mt-2 text-sm text-[var(--n0-text-secondary)]">{error}</p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <Button asChild variant="outline">
            <Link href="/login">Back to login</Link>
          </Button>
          <Button onClick={() => router.replace("/")}>Go home</Button>
        </div>
      </div>
    </main>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<OAuthCallbackLoadingState />}>
      <OAuthCallbackContent />
    </Suspense>
  );
}

