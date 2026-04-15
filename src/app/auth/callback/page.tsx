"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, OctagonAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth/auth-service";
import { appErrorMessage } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";

function OAuthCallbackLoadingState() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="flex items-center gap-3 text-[var(--n0-text-secondary)]">
        <Loader2 className="h-5 w-5 animate-spin" />
        <p className="text-sm">Completing sign in...</p>
      </div>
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
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md rounded-2xl border border-[var(--n0-border-primary)] bg-white p-6 text-center">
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

