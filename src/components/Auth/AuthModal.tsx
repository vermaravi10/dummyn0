"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { auth } from "@/lib/auth/auth-service";
import { Loader2 } from "lucide-react";
import { notify } from "@/lib/notify";
import { ApiError } from "@/lib/api/client";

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
    null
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

  const getReadableError = (err: unknown) => {
    if (err instanceof ApiError) {
      const payload = err.payload as any;
      return payload?.message || payload?.error || err.message;
    }
    if (err instanceof Error) return err.message;
    return "Something went wrong. Please try again.";
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthLoading) return;
    setOauthLoading(provider);
    try {
      const site = typeof window !== "undefined" ? window.location.origin : "";
      const redirectTo = isSignup ? `${site}/on-boarding` : `${site}/`;
      const res = await auth.oauthLogin(provider, redirectTo);
      const url = (res as any)?.data?.url;
      if (!url) throw new Error("Unable to start OAuth flow.");
      window.location.href = url;
    } catch (err) {
      notify.error(getReadableError(err));
    } finally {
      setOauthLoading(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-black/40 z-[1100]"
        showCloseButton={false}
        className="max-w-[calc(100vw-2rem)] z-[1101] sm:max-w-[440px] w-full p-6 sm:p-8 rounded-[20px] sm:rounded-[24px] bg-white border-none shadow-2xl overflow-hidden"
      >
        <DialogHeader className="space-y-0">
          <DialogTitle className="text-[var(--n0-text-primary)] text-center font-[var(--font-family-base)] text-[20px] leading-normal tracking-[-0.4px]">
            {isSignup ? (
              <span className="font-medium">Create your N-Zero account</span>
            ) : (
              <>
                <span className="font-bold">Log in </span>
                <span className="font-medium">to N-Zero</span>
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-2.5 sm:gap-3">
          {/* Google */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => handleOAuth("google")}
            disabled={oauthLoading === "google"}
          >
            {oauthLoading === "google" ? (
              <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
            ) : (
              <Image
                src={assetPath("/assets/Google.png")}
                alt="Google"
                width={20}
                height={20}
                className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0"
              />
            )}
            <span className="truncate">
              {isSignup ? "Create with Google" : "Log in with Google"}
            </span>
          </Button>

          {/* GitHub */}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => handleOAuth("github")}
            disabled={oauthLoading === "github"}
          >
            {oauthLoading === "github" ? (
              <Loader2 className="h-5 w-5 sm:h-6 sm:w-6 animate-spin" />
            ) : (
              <Image
                src={assetPath("/assets/Github.svg")}
                alt="Github"
                width={20}
                height={20}
                className="w-5 h-5 sm:w-6 sm:h-6 flex-shrink-0"
              />
            )}
            <span className="truncate">
              {isSignup ? "Create with Github" : "Log in with Github"}
            </span>
          </Button>

          {/* Apple and Zoho in row */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <Button variant="outline" className="w-full">
              <Image
                src={assetPath("/assets/Apple.svg")}
                alt="Apple"
                width={20}
                height={20}
                className="w-8 h-8 sm:w-6 sm:h-6 flex-shrink-0"
              />
              <span>
                {isMobile
                  ? "Apple"
                  : isSignup
                  ? "Create with Apple"
                  : "Log in with Apple"}
              </span>
            </Button>

            <Button variant="outline" className="w-full">
              <Image
                src={assetPath("/assets/zoho_logo.svg")}
                alt="Zoho"
                width={20}
                height={20}
                className="w-10 h-10 sm:w-8 sm:h-8 flex-shrink-0"
              />
              <span>
                {isMobile
                  ? "Zoho"
                  : isSignup
                  ? "Create with Zoho"
                  : "Log in with Zoho"}
              </span>
            </Button>
          </div>

          {/* Divider */}
          <div className="relative my-1.5 sm:my-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#E8E8E8]"></div>
            </div>
          </div>

          {/* Email/Continue Button */}
          <Button
            onClick={() =>
              router.push(currentMode === "signup" ? "/signup" : "/login")
            }
            variant="outline"
            className="w-full"
          >
            <Mail className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
            <span className="truncate">Continue with Email</span>
          </Button>
        </div>

        {/* Footer */}
        <div className="text-center text-[clamp(0.75rem,2.5vw,0.875rem)]">
          {isSignup ? (
            <>
              <span className="text-[var(--n0-text-secondary)]">Already have an account? </span>
              <Button
                variant="link"
                onClick={() => handleModeChange("login")}
                className="text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)] font-medium p-0 h-auto"
              >
                Log In
              </Button>
            </>
          ) : (
            <>
              <span className="text-[var(--n0-text-secondary)]">New To N-Zero? </span>
              <Button
                variant="link"
                onClick={() => handleModeChange("signup")}
                className="text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)] font-medium p-0 h-auto"
              >
                Create account
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

