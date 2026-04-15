"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/auth/auth-service";
import { notify } from "@/lib/notify";
import { Loader2, OctagonAlert } from "lucide-react";
import { useUserStore } from "@/stores/user.store";
import { appErrorMessage } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";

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
  const userName = useUserStore((state) => state.name);
  const setUser = useUserStore((state) => state.setUser);
  const [formData, setFormData] = useState<OnBoardingFormData>(() => {
    if (typeof window !== "undefined") {
      const draftRaw = sessionBoundary.onboardingDraft.get();
      const draft = draftRaw ? (JSON.parse(draftRaw) as Partial<OnBoardingFormData>) : {};
      return {
        name: draft?.name ?? userName ?? "",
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

  // Capture OAuth hash params on load and persist to localStorage for onboarding.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const synced = sessionBoundary.auth.syncFromOAuthHash();
    if (synced?.accessToken) {

      // Decode JWT payload to extract user info
      try {
        const payload = JSON.parse(
          atob(
            synced.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
          )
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
        }
        if (fullName || emailFromToken || userId) {
          setUser({
            name: fullName || null,
            email: emailFromToken || null,
            userId: userId || null,
          });
        }
      } catch (err) {
        console.warn("Failed to decode OAuth token payload", err);
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    sessionBoundary.onboardingDraft.set(JSON.stringify(formData));
  }, [formData]);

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
        projectTypes: isSelected ? [] : [projectType],
      };
    });
  };

  const handleContinue = async () => {
    if (isSubmitting) return;
    setSubmitError("");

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
      const projectType = formData.projectTypes[0] ?? "Just Exploring";
      const saveResult = await auth.savePersonalization({
        name: formData.name.trim(),
        platforms: formData.platformTypes,
        projectType,
        isEmailVerified: true,
      });
      const savedUser = saveResult?.data?.user;
      const savedEmail = savedUser?.email ?? null;
      const savedUserId = savedUser?.id ?? null;
      const savedName = savedUser?.displayName ?? formData.name.trim();

      if (typeof window !== "undefined") {
        sessionBoundary.onboardingDraft.clear();
        sessionBoundary.onboardingDraft.markCompleted();
        setUser({
          userId: savedUserId,
          name: savedName,
          email: savedEmail,
        });
        const firstName = savedName.split(" ")[0] || savedName;
        const workspaceName = firstName ? `${firstName}'s Workspace` : "My Workspace";
        setUser({ workspaceName });
        sessionBoundary.events.emitAuthChanged();
      }

      notify.success("Profile completed.");
      router.push("/");
    } catch (err: unknown) {
      setSubmitError(appErrorMessage(err, { scope: "auth" }));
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
              <div
                role="alert"
                className="mt-1 flex items-center gap-1 text-[clamp(0.688rem,2.5vw,0.75rem)] text-[var(--n0-text-danger)]"
              >
                <OctagonAlert className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
                <span>{nameErrorMessage}</span>
              </div>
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
        {submitError && (
          <p className="text-center text-sm text-red-500 mt-2">{submitError}</p>
        )}
      </div>

    </div>
  );
}

