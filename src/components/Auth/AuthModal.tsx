"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { useRouter } from "next/navigation";
import { useState, useEffect, type ReactNode } from "react";
import { auth } from "@/lib/auth/auth-service";
import { Loader2 } from "lucide-react";
import { notify } from "@/lib/notify";
import { appErrorMessage } from "@/lib/errors/app-error";

/** Modal shell: blurred #D7DAEC glow + radial surface (design spec). */
function AuthModalSurface({
  children,
  className,
  contentClassName,
}: {
  children: ReactNode;
  className?: string;
  /** Padding / inner layout on top of the radial layer */
  contentClassName?: string;
}) {
  return (
    <div
      className={`relative flex min-h-0 w-full max-h-full flex-1 flex-col overflow-hidden ${className ?? ""}`}
    >
      <div
        className="pointer-events-none absolute left-1/2 top-[22%] z-0 h-[min(100vw,420px)] w-[min(100vw,420px)] max-h-[70vh] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D7DAEC] blur-[150px] sm:h-[min(90vw,480px)] sm:w-[min(90vw,480px)]"
        aria-hidden
      />
      <div
        className={`relative z-[1] flex min-h-0 max-h-full w-full flex-1 flex-col overflow-hidden bg-[radial-gradient(ellipse_115%_95%_at_50%_100%,#ffffff_0%,#f7f8fc_32%,#e4e7f2_62%,#D7DAEC_100%)] ${contentClassName ?? ""}`}
      >
        {children}
      </div>
    </div>
  );
}

interface AuthModalProps {
  mode: "login" | "signup";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isMobile?: boolean;
}

export function AuthModal({
  mode,
  open,
  onOpenChange,
  isMobile = false,
}: AuthModalProps) {
  const router = useRouter();
  const [currentMode, setCurrentMode] = useState<"login" | "signup">(mode);
  const isSignup = currentMode === "signup";
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null,
  );

  // Sync internal state with prop when modal opens
  useEffect(() => {
    if (open) {
      setCurrentMode(mode);
    }
  }, [open, mode]);

  const handleModeChange = (newMode: "login" | "signup") => {
    setCurrentMode(newMode);
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthLoading) return;
    setOauthLoading(provider);
    try {
      const res = await auth.oauthLogin(provider);
      const url = (res as any)?.data?.url;
      if (!url) throw new Error("Unable to start OAuth flow.");
      window.location.href = url;
    } catch (err) {
      notify.error(appErrorMessage(err, { scope: "auth" }));
    } finally {
      setOauthLoading(null);
    }
  };

  const googleLabel = isMobile
    ? "Google"
    : isSignup
      ? "Sign Up with Google"
      : "Log In with Google";
  const appleLabel = isMobile
    ? "Apple"
    : isSignup
      ? "Sign Up with Apple"
      : "Log In with Apple";
  const githubLabel = isSignup ? "Sign Up with Github" : "Log In with Github";

  const authContent = (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      <DialogHeader className="shrink-0 space-y-0">
        <DialogTitle className="text-center text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--n0-text-primary)] [font-family:var(--font-family-base)] sm:text-[24px] md:text-[26px]">
          {isSignup ? (
            <span>Create your account</span>
          ) : (
            <span>Log in to your account</span>
          )}
        </DialogTitle>
      </DialogHeader>

      <div className="mt-6 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-y-contain sm:mt-7 sm:gap-3.5">
        <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-2 gap-3 sm:gap-3.5">
          <Button
            variant="secondary"
            className="h-11 w-full min-w-0 rounded-[999px] border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-1.5 py-0 font-medium leading-none sm:h-12 sm:px-2"
            onClick={() => handleOAuth("google")}
            disabled={oauthLoading === "google"}
          >
            <span className="flex min-h-0 min-w-0 w-full max-w-full flex-nowrap items-center justify-center gap-1 sm:gap-1.5">
              {oauthLoading === "google" ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              ) : (
                <Image
                  src={assetPath("/assets/Google.png")}
                  alt="Google"
                  width={20}
                  height={20}
                  className="h-[15px] w-[15px] shrink-0 sm:h-4 sm:w-4 md:h-5 md:w-5"
                />
              )}
              <span className="whitespace-nowrap text-center leading-tight tracking-tight text-[clamp(9px,2.85vmin,15px)]">
                {googleLabel}
              </span>
            </span>
          </Button>

          <Button
            variant="secondary"
            className="h-11 w-full min-w-0 rounded-[999px] border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-1.5 py-0 font-medium leading-none sm:h-12 sm:px-2"
          >
            <span className="flex min-h-0 min-w-0 w-full max-w-full flex-nowrap items-center justify-center gap-1 sm:gap-1.5">
              <Image
                src={assetPath("/assets/Apple.svg")}
                alt="Apple"
                width={20}
                height={20}
                className="h-[15px] w-[15px] shrink-0 sm:h-4 sm:w-4 md:h-5 md:w-5"
              />
              <span className="whitespace-nowrap text-center leading-tight tracking-tight text-[clamp(9px,2.85vmin,15px)]">
                {appleLabel}
              </span>
            </span>
          </Button>
        </div>

        <Button
          variant="secondary"
          className="h-auto min-h-11 w-full min-w-0 shrink-0 justify-center gap-2 overflow-hidden rounded-[999px] border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-3 py-2.5 text-[13px] font-medium leading-snug whitespace-normal sm:min-h-12 sm:py-3 sm:text-[14px] md:text-[15px]"
          onClick={() => handleOAuth("github")}
          disabled={oauthLoading === "github"}
        >
          {oauthLoading === "github" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Image
              src={assetPath("/assets/Github.svg")}
              alt="Github"
              width={20}
              height={20}
              className="h-4 w-4 shrink-0 sm:h-5 sm:w-5"
            />
          )}
          <span className="min-w-0 text-center">{githubLabel}</span>
        </Button>

        <div
          className="my-1.5 h-px w-full shrink-0 rounded-full bg-[var(--n0-border-primary)] opacity-60 sm:my-2"
          role="separator"
        />

        <Button
          onClick={() =>
            router.push(currentMode === "signup" ? "/signup" : "/login")
          }
          variant="secondary"
          className="h-auto min-h-11 w-full min-w-0 shrink-0 justify-center gap-2 overflow-hidden rounded-[999px] border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-3 py-2.5 text-[13px] font-medium leading-snug whitespace-normal sm:min-h-12 sm:py-3 sm:text-[14px] md:text-[15px]"
        >
          <Mail className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
          <span className="min-w-0 text-center">Continue with Email</span>
        </Button>
      </div>

      <div className="mt-5 shrink-0 text-center text-[14px] leading-relaxed sm:mt-6 sm:text-[15px]">
        {isSignup ? (
          <>
            <span className="text-[var(--n0-text-secondary)]">
              Already have an account?{" "}
            </span>
            <Button
              variant="link"
              onClick={() => handleModeChange("login")}
              className="h-auto p-0 text-[14px] font-semibold text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)] sm:text-[15px]"
            >
              Log In
            </Button>
          </>
        ) : (
          <>
            <span className="text-[var(--n0-text-secondary)]">
              New to N-Zero?{" "}
            </span>
            <Button
              variant="link"
              onClick={() => handleModeChange("signup")}
              className="h-auto p-0 text-[14px] font-semibold text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)] sm:text-[15px]"
            >
              Create account
            </Button>
          </>
        )}
      </div>

      {isSignup && (
        <p className="mt-4 shrink-0 px-1 text-center text-[10px] leading-[1.45] text-[var(--n0-text-secondary)] sm:mt-5 sm:px-2 sm:text-[11px] md:text-[12px]">
          By continuing, you agree to the Terms of Service and Privacy Policy.
        </p>
      )}
    </div>
  );

  return (
    <>
      {isMobile ? (
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerContent className="flex max-h-[min(88dvh,820px)] flex-col overflow-hidden rounded-t-[24px] border-none bg-transparent p-0 shadow-none">
            <AuthModalSurface
              className="flex min-h-0 flex-1 rounded-t-[24px]"
              contentClassName="flex min-h-0 flex-1 flex-col px-5 pb-7 pt-4 sm:px-6 sm:pb-8 sm:pt-5"
            >
              <div className="mx-auto flex min-h-0 w-full max-w-[min(100%,440px)] flex-1 flex-col">
                {authContent}
              </div>
            </AuthModalSurface>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            overlayClassName="z-[1100] bg-black/35"
            showCloseButton={false}
            className="z-[1101] flex max-h-[min(86dvh,640px)] w-full max-w-[min(440px,calc(100vw-1.25rem))] translate-x-[-50%] translate-y-[-50%] flex-col gap-0 overflow-hidden rounded-[24px] border-none bg-transparent p-0 shadow-[0_22px_72px_-14px_rgba(15,23,42,0.2)]"
          >
            <AuthModalSurface
              className="flex min-h-0 max-h-full flex-1 rounded-[24px]"
              contentClassName="flex min-h-0 max-h-full flex-1 flex-col px-7 pb-7 pt-8 sm:px-8 sm:pb-8 sm:pt-9"
            >
              {authContent}
            </AuthModalSurface>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
