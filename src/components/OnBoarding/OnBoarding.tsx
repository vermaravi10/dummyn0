"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/auth/auth-service";
import { notify } from "@/lib/notify";
import { AlertOctagon, Loader2 } from "lucide-react";
import { useUserStore } from "@/stores/user.store";
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { AppBackground, NzeroWordmark } from "@/components/common/AppBackground";

interface OnBoardingFormData {
  name: string;
  platformTypes: string[];
  projectTypes: string[];
}

interface OnboardingFormSectionProps {
  formData: OnBoardingFormData;
  nameId: string;
  nameError: boolean;
  nameErrorMessage: string;
  platformError: string;
  projectTypeError: string;
  onNameChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTogglePlatform: (platform: string) => void;
  onToggleProjectType: (projectType: string) => void;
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
const PLATFORM_LABEL_TO_VALUE: Record<string, string> = {
  "Website / Landing Page": "website_landing_page",
  "SaaS App": "saas_app",
  Design: "design",
  "E-Commerce": "ecommerce",
  Games: "games",
  "Internal Tool": "internal_tool",
  "Prototyping/MVP": "prototype_mvp",
  "Side-Projects": "side_projects",
  Other: "other",
};
const PLATFORM_VALUE_TO_LABEL: Record<string, string> = {
  website_landing_page: "Website / Landing Page",
  saas_app: "SaaS App",
  design: "Design",
  ecommerce: "E-Commerce",
  games: "Games",
  internal_tool: "Internal Tool",
  prototype_mvp: "Prototyping/MVP",
  side_projects: "Side-Projects",
  other: "Other",
};

const PROJECT_TYPE_OPTIONS = ["Personal", "Work", "Just Exploring"];
const NAME_ALLOWED_PATTERN = /^[A-Za-z\s]+$/;
const MAX_NAME_LENGTH = 100;
const MIN_NAME_LENGTH = 5;
const MAX_PLATFORM_SELECTIONS = 5;
const PROJECT_INTENT_TO_LABEL: Record<string, string> = {
  personal: "Personal",
  work: "Work",
  exploring: "Just Exploring",
  just_exploring: "Just Exploring",
};
const PROJECT_LABEL_TO_INTENT: Record<string, string> = {
  Personal: "personal",
  Work: "work",
  "Just Exploring": "exploring",
};

const toStringArray = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];

const getNameValidationMessage = (rawName: string): string => {
  const normalizedName = rawName.trim();

  if (!normalizedName) {
    return "This field cannot be empty. Please enter your name.";
  }
  if (!NAME_ALLOWED_PATTERN.test(normalizedName)) {
    return "Name can only include letters and spaces.";
  }
  if (normalizedName.length < MIN_NAME_LENGTH) {
    return `Name must be at least ${MIN_NAME_LENGTH} characters.`;
  }
  if (normalizedName.length > MAX_NAME_LENGTH) {
    return `Name cannot exceed ${MAX_NAME_LENGTH} characters.`;
  }
  if (normalizedName.split(/\s+/).length < 2) {
    return "Please enter your full name.";
  }

  return "";
};

function ErrorText({ message }: { message: string }) {
  return (
    <div className="mt-1 inline-flex items-center gap-1 text-[13px] leading-[1.45] text-[var(--n0-text-danger)] md:text-[13px]">
      <AlertOctagon className="h-3.5 w-3.5" />
      <p>{message}</p>
    </div>
  );
}

function OnboardingFormSection({
  formData,
  nameId,
  nameError,
  nameErrorMessage,
  platformError,
  projectTypeError,
  onNameChange,
  onTogglePlatform,
  onToggleProjectType,
}: OnboardingFormSectionProps) {
  return (
    <div className="mt-6 space-y-6 md:mt-6 md:space-y-6">
      <div className="space-y-2.5">
        <label htmlFor={nameId} className="block text-[16px] leading-[1.25] font-medium md:text-[15px]">
          What is your name?
        </label>
        <Input
          id={nameId}
          type="text"
          value={formData.name}
          onChange={onNameChange}
          placeholder="Enter Name"
          className={`h-10 rounded-[12px] border bg-white px-[14px] py-[10px] text-[16px] leading-[1.45] shadow-none focus:outline-none focus:ring-0 focus-visible:outline-none focus-visible:ring-0 md:h-[36px] md:text-[15px] ${
            nameError
              ? "border-[var(--n0-text-danger)] focus:border-[var(--n0-text-danger)] focus-visible:border-[var(--n0-text-danger)]"
              : "border-[var(--n0-border-primary)] focus:border-[var(--n0-input-border-active)] focus-visible:border-[var(--n0-input-border-active)]"
          }`}
        />
        {nameError && nameErrorMessage && <ErrorText message={nameErrorMessage} />}
      </div>

      <div className="space-y-2.5">
        <label className="block text-[16px] leading-[1.25] font-medium md:text-[15px]">
          What type of platform do you want to create?
        </label>
        <div className="flex flex-wrap gap-2">
          {PLATFORM_OPTIONS.map((platform) => (
            <Button
              key={platform}
              variant="click-chip"
              size="click-chip"
              checked={formData.platformTypes.includes(platform)}
              onClick={() => onTogglePlatform(platform)}
              className="h-[32px] border-[#E8E9EA] px-3 text-[13px] leading-[1.2] tracking-[-0.02em] font-normal md:h-[28px] md:px-3 md:text-[12px]"
            >
              {platform}
            </Button>
          ))}
        </div>
        {platformError && <ErrorText message={platformError} />}
      </div>

      <div className="space-y-2.5">
        <label className="block text-[16px] leading-[1.25] font-medium md:text-[15px]">
          What type of project your are building?
        </label>
        <div className="flex flex-wrap gap-2">
          {PROJECT_TYPE_OPTIONS.map((projectType) => (
            <Button
              key={projectType}
              variant="click-chip"
              size="click-chip"
              checked={formData.projectTypes.includes(projectType)}
              onClick={() => onToggleProjectType(projectType)}
              className="h-[32px] border-[#E8E9EA] px-3 text-[13px] leading-[1.2] tracking-[-0.02em] font-normal md:h-[28px] md:px-3 md:text-[12px]"
            >
              {projectType}
            </Button>
          ))}
        </div>
        {projectTypeError && <ErrorText message={projectTypeError} />}
      </div>
    </div>
  );
}

export function OnBoarding() {
  const router = useRouter();
  const userName = useUserStore((state) => state.name);
  const setUser = useUserStore((state) => state.setUser);
  const [formData, setFormData] = useState<OnBoardingFormData>(() => {
    if (typeof window !== "undefined") {
      const draftRaw = sessionBoundary.onboardingDraft.get();
      const draft = draftRaw ? (JSON.parse(draftRaw) as Partial<OnBoardingFormData>) : {};
      return {
        name: draft.name ?? userName ?? "",
        platformTypes: draft.platformTypes ?? [],
        projectTypes: draft.projectTypes ?? [],
      };
    }
    return { name: "", platformTypes: [], projectTypes: [] };
  });
  const [nameError, setNameError] = useState(false);
  const [nameErrorMessage, setNameErrorMessage] = useState("");
  const [platformError, setPlatformError] = useState("");
  const [projectTypeError, setProjectTypeError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBootstrappingOnboarding, setIsBootstrappingOnboarding] = useState(true);
  const saveDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedPayloadRef = useRef<string>("");
  const handleAuthExpiry = (error: unknown) => {
    const normalized = toAppError(error, { scope: "auth" });
    const isExpiredSession =
      normalized.code === "auth_session_expired" ||
      normalized.code === "auth_unauthorized";
    if (!isExpiredSession) return false;
    notify.error(appErrorMessage(normalized, { scope: "auth" }));
    sessionBoundary.auth.logout();
    setSubmitError(appErrorMessage(normalized, { scope: "auth" }));
    router.replace("/login");
    return true;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    const synced = sessionBoundary.auth.syncFromOAuthHash();
    if (synced?.accessToken) {
      try {
        const payload = JSON.parse(
          atob(synced.accessToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))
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
        if (fullName.trim() || emailFromToken || userId) {
          setUser({
            ...(fullName.trim() ? { name: fullName.trim() } : {}),
            email: emailFromToken || null,
            userId: userId || null,
          });
        }
      } catch (err) {
        console.warn("Failed to decode OAuth token payload", err);
      }
    }
  }, [setUser]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    sessionBoundary.onboardingDraft.set(JSON.stringify(formData));
  }, [formData]);

  useEffect(() => {
    let isMounted = true;
    const hydrateOnboarding = async () => {
      try {
        const result = await auth.getOnboardingCurrent();
        const session = result?.data?.session;
        const answers = (session?.answers ?? {}) as Record<string, unknown>;
        const status = session?.status;

        if (!isMounted) return;

        if (status === "completed" || status === "skipped") {
          sessionBoundary.onboardingDraft.markCompleted(status);
          router.replace("/");
          return;
        }

        const serverName = typeof answers.name === "string" ? answers.name : "";
        const serverPlatforms = toStringArray(
          answers.platform_types ?? answers.platformTypes
        );
        const mappedPlatforms = serverPlatforms
          .map((item) => PLATFORM_VALUE_TO_LABEL[item] ?? item)
          .filter((item) => PLATFORM_OPTIONS.includes(item));
        const rawProjectIntent =
          typeof answers.project_intent === "string"
            ? answers.project_intent
            : typeof answers.projectType === "string"
              ? answers.projectType
              : "";
        const mappedProject =
          PROJECT_INTENT_TO_LABEL[rawProjectIntent] ??
          (PROJECT_TYPE_OPTIONS.includes(rawProjectIntent) ? rawProjectIntent : "");

        setFormData((prev) => ({
          name: serverName || prev.name,
          platformTypes: mappedPlatforms.length ? mappedPlatforms : prev.platformTypes,
          projectTypes: mappedProject ? [mappedProject] : prev.projectTypes,
        }));
      } catch (err) {
        if (handleAuthExpiry(err)) return;
        console.warn("[onboarding] failed to fetch onboarding current state", err);
      } finally {
        if (isMounted) setIsBootstrappingOnboarding(false);
      }
    };

    void hydrateOnboarding();
    return () => {
      isMounted = false;
    };
  }, [router]);

  useEffect(() => {
    if (isBootstrappingOnboarding || isSubmitting) return;
    const answers: Record<string, unknown> = {
      name: formData.name.trim(),
      platform_types: formData.platformTypes.map(
        (label) => PLATFORM_LABEL_TO_VALUE[label] ?? label
      ),
      project_intent: formData.projectTypes[0]
        ? PROJECT_LABEL_TO_INTENT[formData.projectTypes[0]] ?? formData.projectTypes[0]
        : undefined,
    };
    const currentQuestionKey = !formData.name.trim()
      ? "name"
      : !formData.platformTypes.length
        ? "platform_types"
        : "project_intent";

    const payload = JSON.stringify({ answers, currentQuestionKey });
    if (payload === lastSavedPayloadRef.current) return;

    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(async () => {
      try {
        await auth.saveOnboardingCurrent({
          answers,
          currentQuestionKey,
        });
        lastSavedPayloadRef.current = payload;
      } catch (err) {
        if (handleAuthExpiry(err)) return;
        console.warn("[onboarding] failed to save onboarding progress", err);
      }
    }, 600);

    return () => {
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    };
  }, [formData, isBootstrappingOnboarding, isSubmitting]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const sanitizedValue = e.target.value.replace(/[^A-Za-z\s]/g, "");
    const exceedsMaxLength = sanitizedValue.length > MAX_NAME_LENGTH;
    const nextValue = exceedsMaxLength
      ? sanitizedValue.slice(0, MAX_NAME_LENGTH)
      : sanitizedValue;

    setFormData((prev) => ({ ...prev, name: nextValue }));
    const validationMessage = exceedsMaxLength
      ? `Name cannot exceed ${MAX_NAME_LENGTH} characters.`
      : getNameValidationMessage(nextValue);
    setNameError(Boolean(validationMessage));
    setNameErrorMessage(validationMessage);
  };

  const handlePlatformTypeToggle = (platform: string) => {
    setPlatformError("");
    setFormData((prev) => {
      const isSelected = prev.platformTypes.includes(platform);
      if (!isSelected && prev.platformTypes.length >= MAX_PLATFORM_SELECTIONS) {
        setPlatformError(`You can select up to ${MAX_PLATFORM_SELECTIONS} platform types.`);
        return prev;
      }
      return {
        ...prev,
        platformTypes: isSelected
          ? prev.platformTypes.filter((p) => p !== platform)
          : [...prev.platformTypes, platform],
      };
    });
  };

  const handleProjectTypeToggle = (projectType: string) => {
    setProjectTypeError("");
    setFormData((prev) => {
      const isSelected = prev.projectTypes.includes(projectType);
      return {
        ...prev,
        projectTypes: isSelected ? [] : [projectType],
      };
    });
  };

  const handleContinue = async () => {
    if (isSubmitting) {
      console.warn("[onboarding] blocked: submit already in progress");
      return;
    }
    setSubmitError("");
    setNameError(false);
    setNameErrorMessage("");
    setPlatformError("");
    setProjectTypeError("");

    const normalizedName = formData.name.trim();
    const nameValidationMessage = getNameValidationMessage(formData.name);
    if (nameValidationMessage) {
      console.warn("[onboarding] validation failed: invalid name", {
        name: formData.name,
      });
      setNameError(true);
      setNameErrorMessage(nameValidationMessage);
      return;
    }

    if (!formData.platformTypes.length) {
      console.warn("[onboarding] validation failed: no platform selected");
      setPlatformError("Select at least one platform type.");
      return;
    }

    if (!formData.projectTypes.length) {
      console.warn("[onboarding] validation failed: no project type selected");
      setProjectTypeError("Select project type.");
      return;
    }

    setIsSubmitting(true);
    try {
      const projectType = formData.projectTypes[0] ?? "Just Exploring";
      const answers: Record<string, unknown> = {
        name: normalizedName,
        platform_types: formData.platformTypes.map(
          (label) => PLATFORM_LABEL_TO_VALUE[label] ?? label
        ),
        project_intent: PROJECT_LABEL_TO_INTENT[projectType] ?? projectType,
      };
      console.debug("[onboarding] submitting personalization", {
        name: normalizedName,
        platformsCount: formData.platformTypes.length,
        projectType,
        hasAccessToken:
          typeof window !== "undefined" &&
          Boolean(window.localStorage.getItem("n0_access_token")),
      });
      const saveResult = await auth.completeOnboardingCurrent({
        answers,
      });
      console.debug("[onboarding] personalization saved", saveResult);

      const savedUser = saveResult?.data?.user;
      const savedEmail = savedUser?.email ?? null;
      const savedUserId = savedUser?.id ?? null;
      const savedName = savedUser?.displayName ?? normalizedName;

      if (typeof window !== "undefined") {
        sessionBoundary.onboardingDraft.clear();
        sessionBoundary.onboardingDraft.markCompleted("completed");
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
      router.replace("/");
    } catch (err: unknown) {
      if (handleAuthExpiry(err)) return;
      console.error("[onboarding] personalization failed", err);
      setSubmitError(appErrorMessage(err, { scope: "auth" }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSkip = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await auth.skipOnboardingCurrent();
      if (typeof window !== "undefined") {
        sessionBoundary.onboardingDraft.clear();
        sessionBoundary.onboardingDraft.markCompleted("skipped");
      }
      router.replace("/");
    } catch (err) {
      if (handleAuthExpiry(err)) return;
      setSubmitError(appErrorMessage(err, { scope: "auth" }));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="n0-auth-shell h-[100dvh] overflow-hidden text-[#192028] font-[var(--font-family-base)]">
      <div className="hidden h-full p-4 md:block">
        <AppBackground className="onboarding-scrollbar overflow-y-auto">
          <div className="mx-auto mt-[52px] w-full max-w-[411px] px-4">
            <h1 className="text-center text-2xl font-semibold leading-[1.25] tracking-normal text-[var(--n0-text-primary)]">
              Personalize your Nzero
            </h1>

            <OnboardingFormSection
              formData={formData}
              nameId="name-desktop"
              nameError={nameError}
              nameErrorMessage={nameErrorMessage}
              platformError={platformError}
              projectTypeError={projectTypeError}
              onNameChange={handleNameChange}
              onTogglePlatform={handlePlatformTypeToggle}
              onToggleProjectType={handleProjectTypeToggle}
            />

            <div className="flex items-center justify-between pt-6">
              <Button
                type="button"
                onClick={handleSkip}
                variant="tertiary"
                size="lg"
                className="h-8 min-w-[62px] rounded-[28px] px-4 text-[13px] font-medium leading-[1.25]"
                disabled={isSubmitting}
              >
                Skip
              </Button>
              <Button
                onClick={handleContinue}
                variant="primary"
                size="lg"
                className="h-10 w-[120px] rounded-[var(--n0-btn-radius-lg)] px-[var(--n0-btn-px-lg)] py-[var(--n0-btn-py-lg)] text-sm font-medium leading-[1.25]"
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

            {submitError && <p className="mt-3 text-sm text-[var(--n0-text-danger)]">{submitError}</p>}
          </div>
        </AppBackground>
      </div>

      <div className="n0-auth-mobile-surface onboarding-scrollbar h-full overflow-y-auto md:hidden">
        <div className="mx-auto w-full max-w-[375px] px-4 pb-28 pt-3">
          <div className="mt-6 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Menu"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D7DCE1] bg-white"
              >
                <span className="relative block h-[10px] w-[10px]">
                  <span className="absolute left-0 right-0 top-0 h-[1px] bg-[#7A7E84]" />
                  <span className="absolute left-0 right-0 top-[4px] h-[1px] bg-[#7A7E84]" />
                  <span className="absolute left-0 right-0 top-[8px] h-[1px] bg-[#7A7E84]" />
                </span>
              </button>
              <NzeroWordmark mobile />
            </div>
            <Button
              type="button"
              onClick={handleSkip}
              variant="tertiary"
              size="lg"
              className="h-8 min-w-[62px] rounded-[28px] px-4 text-[12px] font-medium"
              disabled={isSubmitting}
            >
              Skip
            </Button>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[328px]">
            <h1 className="whitespace-nowrap text-center text-2xl font-semibold leading-[1.25] tracking-normal text-[var(--n0-text-primary)]">
              Personalize your Nzero
            </h1>

            <OnboardingFormSection
              formData={formData}
              nameId="name-mobile"
              nameError={nameError}
              nameErrorMessage={nameErrorMessage}
              platformError={platformError}
              projectTypeError={projectTypeError}
              onNameChange={handleNameChange}
              onTogglePlatform={handlePlatformTypeToggle}
              onToggleProjectType={handleProjectTypeToggle}
            />
          </div>

          <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white to-transparent px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-6">
            <Button
              onClick={handleContinue}
              variant="primary"
              size="default"
              className="mx-auto h-10 w-full max-w-[375px] rounded-[28px] text-[16px] font-medium leading-[1.25]"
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
            {submitError && <p className="mt-2 text-center text-sm text-[var(--n0-text-danger)]">{submitError}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
 
