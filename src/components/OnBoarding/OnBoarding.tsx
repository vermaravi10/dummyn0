"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/auth/auth-service";
import { ApiError } from "@/lib/api/client";
import { notify } from "@/lib/notify";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { AUTH_ENDPOINTS } from "@/lib/api/endpoint";

interface OnBoardingFormData {
  name: string;
  platformTypes: string[];
  projectTypes: string[];
}

const PLATFORM_OPTIONS = [
  "Website / Landing Page",
  "SaaS App",
  "Design",
  "E-Commerce",
  "Games",
  "Internal Tool",
  "Prototyping/MVP",
  "Side-Projects",
  "Other",
];

const PROJECT_TYPE_OPTIONS = ["Personal", "Work", "Just Exploring"];

export function OnBoarding() {
  const router = useRouter();
  const [formData, setFormData] = useState<OnBoardingFormData>(() => {
    if (typeof window !== "undefined") {
      const storedName = localStorage.getItem("n0_user_name") ?? "";
      const draftRaw = localStorage.getItem("n0_onboarding_draft");
      const draft = draftRaw ? (JSON.parse(draftRaw) as Partial<OnBoardingFormData>) : {};
      return {
        name: draft?.name ?? storedName,
        platformTypes: draft?.platformTypes ?? [],
        projectTypes: draft?.projectTypes ?? [],
      };
    }
    return { name: "", platformTypes: [], projectTypes: [] };
  });
  const [nameError, setNameError] = useState(false);
  const [nameErrorMessage, setNameErrorMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [showVerificationNotice, setShowVerificationNotice] = useState(false);

  const getReadableError = (err: unknown) => {
    if (err instanceof ApiError) {
      const payload = err.payload as any;
      return payload?.message || payload?.error || err.message;
    }
    if (err instanceof Error) return err.message;
    return "Something went wrong. Please try again.";
  };

  // Capture OAuth hash params on load and persist to localStorage for onboarding.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash?.replace("#", "");
    if (!hash) return;

    const params = new URLSearchParams(hash);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    const expiresIn = params.get("expires_in");

    if (accessToken) {
      localStorage.setItem("n0_access_token", accessToken);
      localStorage.setItem("n0_refresh_token", refreshToken ?? "");
      localStorage.setItem("n0_token_type", "oauth");
      if (expiresIn) {
        const expiry = Math.floor(Date.now() / 1000) + Number(expiresIn);
        localStorage.setItem("n0_token_expiry", String(expiry));
      }

      // Decode JWT payload to extract user info
      try {
        const payload = JSON.parse(
          atob(accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
        );
        const fullName =
          payload?.user_metadata?.full_name ||
          payload?.user_metadata?.name ||
          payload?.full_name ||
          payload?.name ||
          "";
        const emailFromToken = payload?.email || payload?.user_metadata?.email || "";
        const userId = payload?.sub || payload?.user_id;

        if (fullName) {
          setFormData((prev) => ({ ...prev, name: fullName }));
          localStorage.setItem("n0_user_name", fullName);
        }
        if (emailFromToken) {
          localStorage.setItem("n0_user_email", emailFromToken);
        }
        if (userId) {
          localStorage.setItem("n0_user_id", userId);
        }
      } catch (err) {
        console.warn("Failed to decode OAuth token payload", err);
      }

      window.dispatchEvent(new Event("n0-auth-changed"));
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    localStorage.setItem("n0_onboarding_draft", JSON.stringify(formData));
  }, [formData]);

  // useEffect(() => {
  //   if (typeof window === "undefined") return;
  //   // const checkCompletion = () => {
  //   //   const completed = localStorage.getItem("n0_onboarding_completed") === "true";
  //   //   if (completed) {
  //   //     router.push("/");
  //   //   }
  //   // };

  //   checkCompletion();
  //   window.addEventListener("n0-auth-changed", checkCompletion as EventListener);
  //   window.addEventListener("storage", checkCompletion);
  //   return () => {
  //     window.removeEventListener("n0-auth-changed", checkCompletion as EventListener);
  //     window.removeEventListener("storage", checkCompletion);
  //   };
  // }, [router]);

  useEffect(() => {
    let isActive = true;
    const checkEmailVerification = async () => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("n0_access_token");
      if (!token) {
        if (isActive) setEmailVerified(false);
        return;
      }
      try {
        const res = await fetch(AUTH_ENDPOINTS.user, {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
            Authorization: `Bearer ${token}`,
          },
        });
        const payload = await res.json();
        if (!res.ok) {
          if (isActive) setEmailVerified(false);
          return;
        }
        const verified = Boolean(
          payload?.email_confirmed_at || payload?.user_metadata?.email_verified
        );
        if (isActive) setEmailVerified(verified);
      } catch {
        if (isActive) setEmailVerified(false);
      }
    };

    const handleAuthChanged = () => {
      checkEmailVerification();
    };

    checkEmailVerification();
    window.addEventListener("n0-auth-changed", handleAuthChanged as EventListener);
    window.addEventListener("storage", handleAuthChanged);
    return () => {
      isActive = false;
      window.removeEventListener("n0-auth-changed", handleAuthChanged as EventListener);
      window.removeEventListener("storage", handleAuthChanged);
    };
  }, []);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e?.target?.value;
    setFormData((prev) => ({ ...prev, name: value }));
    setNameError(false);
    setNameErrorMessage("");
  };

  const handlePlatformTypeToggle = (platform: string) => {
    setFormData((prev) => {
      const isSelected = prev.platformTypes.includes(platform);
      return {
        ...prev,
        platformTypes: isSelected
          ? prev.platformTypes.filter((p) => p !== platform)
          : [...prev.platformTypes, platform],
      };
    });
  };

  const handleProjectTypeToggle = (projectType: string) => {
    setFormData((prev) => {
      const isSelected = prev.projectTypes.includes(projectType);
      return {
        ...prev,
        projectTypes: isSelected
          ? prev.projectTypes.filter((p) => p !== projectType)
          : [...prev.projectTypes, projectType],
      };
    });
  };

  const handleContinue = async () => {
    if (isSubmitting) return;
    setSubmitError("");
    setShowVerificationNotice(false);

    if (emailVerified === false) {
      setShowVerificationNotice(true);
      return;
    }

    // Validate name (mandatory field)
    if (!formData.name.trim()) {
      setNameError(true);
      setNameErrorMessage("Please enter your full name");
      return;
    }

    // Additional validation: check if name has at least first and last name
    const nameParts = formData?.name?.trim()?.split(/\s+/);
    if (nameParts?.length < 2) {
      setNameError(true);
      setNameErrorMessage("Please enter your full name");
      return;
    }

    setIsSubmitting(true);
    try {
      let userId: string | null = null;
      let email: string | null = null;

      if (typeof window !== "undefined") {
        userId = localStorage.getItem("n0_user_id");
        email = localStorage.getItem("n0_user_email");
      }

      if (!userId) {
        const sessionRes = await auth.getSession();
        userId = sessionRes.data?.session.userId ?? null;
        email = sessionRes.data?.session.email ?? null;
      }

      if (!userId) {
        throw new Error("Session not found. Please login again.");
      }

      const projectType = formData.projectTypes[0] ?? null;

      await auth.initializeUser(userId, formData.name.trim(), email, formData.platformTypes, projectType);

      if (typeof window !== "undefined") {
        localStorage.removeItem("n0_onboarding_draft");
        localStorage.setItem("n0_onboarding_completed", "true");
        localStorage.setItem("n0_user_name", formData.name.trim());
        if (email) localStorage.setItem("n0_user_email", email);
        const firstName = formData.name.trim().split(" ")[0] || formData.name.trim();
        const workspaceName = firstName ? `${firstName}'s Workspace` : "My Workspace";
        localStorage.setItem("n0_workspace_name", workspaceName);
        window.dispatchEvent(new Event("n0-auth-changed"));
      }

      const tokenType = typeof window !== "undefined" ? localStorage.getItem("n0_token_type") : null;
      const message =
        tokenType && tokenType.toLowerCase() === "oauth"
          ? "Profile completed."
          : "Profile completed. Please verify your email to continue.";
      notify.success(message);
      router.push("/");
    } catch (err: unknown) {
      setSubmitError(getReadableError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E3E8ED] flex flex-col items-center justify-between md:justify-center p-4 md:p-8 pt-[clamp(5rem,12vh,6rem)] md:pt-[clamp(1rem,15vh,3rem)] pb-4 md:pb-8">
      <Card className="w-full max-w-[min(80vw,500px)] bg-white rounded-[clamp(1rem,3vw,1.5rem)] shadow-lg border-0 flex-shrink-0">
        <CardHeader className="pb-[clamp(1.5rem,4vw,2rem)]">
          <CardTitle className="text-center text-[clamp(1.25rem,5vw,1.75rem)] font-medium text-[#192028]">
            Personalize your N-Zero
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-[clamp(1.5rem,4vw,2rem)] pb-[clamp(2rem,6vw,3rem)]">
          {/* Name Input Section */}
          <div className="space-y-2">
            <label
              htmlFor="name"
              className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028]"
            >
              What is your name? <span className="text-red-500">*</span>
            </label>
            <Input
              id="name"
              type="text"
              value={formData?.name}
              onChange={handleNameChange}
              placeholder="Enter your full name"
              className={`h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)] ${
                nameError
                  ? "border-red-500 focus-visible:ring-red-500"
                  : "border-[#E5E7EB]"
              }`}
            />
            {nameError && nameErrorMessage && (
              <p className="text-[clamp(0.688rem,2.5vw,0.75rem)] text-red-500 mt-1">
                {nameErrorMessage}
              </p>
            )}
          </div>

          {/* Platform Type Section */}
          <div className="space-y-3">
            <label className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028] block">
              What type of platform do you want to create?
            </label>
            <div className="flex flex-wrap gap-2 md:gap-[clamp(0.5rem,1.5vw,0.75rem)]">
              {PLATFORM_OPTIONS?.map((platform) => (
                <Button
                  key={platform}
                  variant="click-chip"
                  size="click-chip"
                  checked={formData.platformTypes.includes(platform)}
                  onClick={() => handlePlatformTypeToggle(platform)}
                  className="justify-start text-left text-[clamp(0.813rem,3vw,0.875rem)] font-normal"
                >
                  {platform}
                </Button>
              ))}
            </div>
          </div>

          {/* Project Type Section */}
          <div className="space-y-3">
            <label className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028] block">
              What type of project you are building?
            </label>
            <div className="flex flex-wrap gap-2 md:gap-[clamp(0.5rem,1.5vw,0.75rem)]">
              {PROJECT_TYPE_OPTIONS?.map((projectType) => (
                <Button
                  key={projectType}
                  variant="click-chip"
                  size="click-chip"
                  checked={formData?.projectTypes?.includes(projectType)}
                  onClick={() => handleProjectTypeToggle(projectType)}
                  className="text-[clamp(0.813rem,3vw,0.875rem)] font-normal"
                >
                  {projectType}
                </Button>
              ))}
            </div>
          </div>

          {/* Continue Button - Desktop */}
          <div className="hidden md:flex justify-end pt-4">
            <Button
              onClick={handleContinue}
              variant="primary"
              size="default"
              className="md:w-auto min-w-[120px]"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Please wait...
                </span>
              ) : (
                "Continue"
              )}
            </Button>
            </div>

          {showVerificationNotice && emailVerified === false && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
              Please verify your email to continue.
            </div>
          )}
          {emailVerified === true && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Email verified ✓
            </div>
          )}
          {submitError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
              {submitError}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Continue Button - Mobile */}
      <div className="w-full max-w-[min(80vw,600px)] pt-4 flex-shrink-0 md:hidden xl:hidden">
        <Button
          onClick={handleContinue}
          variant="primary"
          size="default"
          className="w-full min-w-[120px]"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <span className="inline-flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait...
            </span>
          ) : (
            "Continue"
          )}
        </Button>
         {showVerificationNotice && emailVerified === false && (
        <p className="text-center text-sm text-amber-700 mt-2">
          Please verify your email to continue.
        </p>
      )}
      {emailVerified === true && (
        <p className="text-center text-sm text-emerald-700 mt-2">Email verified ✓</p>
      )}
      {submitError && (
        <p className="text-center text-sm text-red-500 mt-2">{submitError}</p>
      )}
      </div>
     
    </div>
  );
}
