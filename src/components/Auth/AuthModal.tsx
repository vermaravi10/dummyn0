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
  const ssoIconWrapClassName =
    "flex h-[18px] w-[18px] shrink-0 items-center justify-center";
  const googleIconClassName = "h-[15px] w-[15px]";
  const appleIconClassName = "h-[22px] w-[22px]";
  const githubIconClassName = "h-[22px] w-[22px]";

  const authContent = (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {/* Same layout shell for login + signup; keep title centered at all breakpoints. */}
      <DialogHeader className="shrink-0 space-y-0 text-center sm:text-center">
        <DialogTitle className="text-center text-[22px] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--n0-text-primary)] [font-family:var(--font-family-display)] sm:text-[24px] md:text-[26px]">
          {isSignup ? (
            <span>Create your account</span>
          ) : (
            <span>Log in to Nzero</span>
          )}
        </DialogTitle>
      </DialogHeader>

      <div className="mt-6 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-y-contain sm:mt-7 sm:gap-[18px]">
        <div className="grid min-h-0 min-w-0 shrink-0 grid-cols-2 gap-3.5 sm:gap-4">
          <Button
            variant="secondary"
            className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0"
            onClick={() => handleOAuth("google")}
            disabled={oauthLoading === "google"}
          >
            {oauthLoading === "google" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <span className={ssoIconWrapClassName}>
                <Image
                  src={assetPath("/assets/Google.png")}
                  alt="Google"
                  width={15}
                  height={15}
                  className={googleIconClassName}
                />
              </span>
            )}
            <span className="whitespace-nowrap text-[13px] font-medium leading-none tracking-tight sm:text-[14px]">
              {googleLabel}
            </span>
          </Button>

          <Button
            variant="secondary"
            className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0"
          >
            <span className={ssoIconWrapClassName}>
              <Image
                src={assetPath("/assets/Apple.svg")}
                alt="Apple"
                width={22}
                height={22}
                className={appleIconClassName}
              />
            </span>
            <span className="whitespace-nowrap text-[13px] font-medium leading-none tracking-tight sm:text-[14px]">
              {appleLabel}
            </span>
          </Button>
        </div>

        <Button
          variant="secondary"
          className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0"
          onClick={() => handleOAuth("github")}
          disabled={oauthLoading === "github"}
        >
          {oauthLoading === "github" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <span className={ssoIconWrapClassName}>
              <Image
                src={assetPath("/assets/Github.svg")}
                alt="Github"
                width={22}
                height={22}
                className={githubIconClassName}
              />
            </span>
          )}
          <span className="text-[13px] font-medium leading-none sm:text-[14px]">
            {githubLabel}
          </span>
        </Button>

        <div
          className="my-0.5 h-px w-full shrink-0 bg-[#c6d0d8]/60 sm:my-1"
          role="separator"
          aria-hidden
        />

        <Button
          onClick={() =>
            router.push(currentMode === "signup" ? "/signup" : "/login")
          }
          variant="secondary"
          className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0"
        >
          <Mail className="h-[15px] w-[15px] shrink-0" />
          <span className="text-[13px] font-medium leading-none sm:text-[14px]">
            Continue with Email
          </span>
        </Button>
      </div>

      <div className="mt-6 shrink-0 text-center text-[14px] leading-relaxed sm:mt-8 sm:text-[15px]">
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
        <p className="mt-4 shrink-0 px-0 text-center text-[10px] leading-[1.45] text-[var(--n0-text-secondary)] sm:mt-5 sm:text-[11px] md:text-[12px]">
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
              contentClassName="flex min-h-0 flex-1 flex-col px-6 pb-8 pt-5 sm:px-8 sm:pb-10 sm:pt-6"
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
            className="z-[1101] flex max-h-[min(86dvh,640px)] w-full max-w-[min(460px,calc(100vw-2.5rem))] translate-x-[-50%] translate-y-[-50%] flex-col gap-0 overflow-hidden rounded-[24px] border-none bg-transparent p-0 shadow-[0_22px_72px_-14px_rgba(15,23,42,0.2)]"
          >
            <AuthModalSurface
              className="flex min-h-0 max-h-full flex-1 rounded-[24px]"
              contentClassName="flex min-h-0 max-h-full flex-1 flex-col px-8 pb-8 pt-8 sm:px-10 sm:pb-10 sm:pt-9"
            >
              {authContent}
            </AuthModalSurface>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
