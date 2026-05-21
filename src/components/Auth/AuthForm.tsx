"use client";

import { PasswordRequirementsMessage } from "@/components/Auth/PasswordRequirements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { getPasswordRequirements, validateEmail } from "@/lib/validation";
import { passesPasswordExitGate } from "@/lib/password-strength";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/auth/auth-service";
import { notify, notifyKey } from "@/lib/notify";
import { Loader2, OctagonAlert } from "lucide-react";
import { useUserStore } from "@/stores/user.store";
import { appErrorMessage, toAppError } from "@/lib/errors/app-error";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import { ApiError } from "@/lib/api/client";

interface AuthFormProps {
  mode: "login" | "signup";
  isMobile?: boolean;
  showEmailSection?: boolean;
}

export function AuthForm({
  mode,
  isMobile = false,
  showEmailSection = false,
}: AuthFormProps) {
  const SIGNUP_EMAIL_MAX_LENGTH = 50;
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  /** Shown in the red card above email/password when API signals account locked. */
  const [lockedAccountBanner, setLockedAccountBanner] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null,
  );
  const isSignup = mode === "signup";
  const setUser = useUserStore((state) => state.setUser);

  // Reset validation/errors when mode changes
  useEffect(() => {
    setPassword("");
    setEmailError(false);
    setEmailErrorMessage("");
    setPasswordError(false);
    setPasswordErrorMessage("");
    setSubmitError("");
    setLockedAccountBanner("");
    setIsSubmitting(false);
  }, [mode]);

  const passwordRequirements = getPasswordRequirements(password);

  useEffect(() => {
    router.prefetch("/signup");
    router.prefetch("/login");
  }, [router]);

  const validateEmailField = (
    value: string = email,
    showErrors: boolean = true,
  ) => {
    const trimmedEmail = value.trim();

    if (!trimmedEmail) {
      if (showErrors) {
        setEmailError(true);
        setEmailErrorMessage("Please enter an email ID");
      }
      return false;
    }
    if (isSignup && trimmedEmail.length > SIGNUP_EMAIL_MAX_LENGTH) {
      if (showErrors) {
        setEmailError(true);
        setEmailErrorMessage("Email ID cannot exceed 50 characters");
      }
      return false;
    }
    if (!validateEmail(value)) {
      if (showErrors) {
        setEmailError(true);
        setEmailErrorMessage("Please enter a valid email ID");
      }
      return false;
    }
    if (showErrors) {
      setEmailError(false);
      setEmailErrorMessage("");
    }
    return true;
  };

  const validatePasswordField = (
    value: string = password,
    isLoginFlow: boolean,
    showErrors: boolean = true,
  ) => {
    if (!value) {
      if (showErrors) {
        setPasswordError(true);
        setPasswordErrorMessage("Please enter a password");
      }
      return false;
    }
    if (!isLoginFlow && !passesPasswordExitGate(value)) {
      if (showErrors) {
        setPasswordError(true);
        setPasswordErrorMessage("");
      }
      return false;
    }
    if (showErrors) {
      setPasswordError(false);
      setPasswordErrorMessage("");
    }
    return true;
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthLoading) return;
    setSubmitError("");
    setLockedAccountBanner("");
    setOauthLoading(provider);
    try {
      const res = await auth.oauthLogin(provider);
      const url = (res as any)?.data?.url;
      if (!url) {
        throw new Error("Unable to start OAuth flow.");
      }
      window.location.href = url;
    } catch (err) {
      setSubmitError(appErrorMessage(err, { scope: "auth" }));
      setLockedAccountBanner("");
    } finally {
      setOauthLoading(null);
    }
  };

  const handleContinue = async () => {
    if (isSubmitting) return;
    setSubmitError("");
    setLockedAccountBanner("");

    if (!isSignup) {
      const validEmail = validateEmailField(email, false);
      const validPassword = validatePasswordField(password, true, false);
      if (!validEmail || !validPassword) return;

      setIsSubmitting(true);
      try {
        const loginRes = await auth.login(email, password);
        const session = loginRes.data?.session;
        const userId = session?.userId;
        const accessToken = session?.accessToken;
        const refreshToken = session?.refreshToken;

        if (!userId) {
          throw new Error("Unable to login. Please try again.");
        }

        if (typeof window !== "undefined") {
          if (accessToken) {
            sessionBoundary.auth.login({
              accessToken,
              refreshToken: refreshToken ?? null,
              tokenType: "email",
            });
          }
          sessionBoundary.auth.setAuthFlow("login");
          setUser({
            userId,
            email: email ?? null,
            name: session?.profile?.full_name ?? null,
            workspaceName: session?.workspaceName ?? null,
          });
        }

        notifyKey("auth.login.success");
        const onboarding = await auth.getOnboardingCurrent();
        const onboardingStatus = onboarding?.data?.session?.status;
        const needsOnboarding =
          onboardingStatus === "not_started" ||
          onboardingStatus === "in_progress";
        router.replace(needsOnboarding ? "/on-boarding" : "/");
      } catch (err: unknown) {
        const normalized = toAppError(err, { scope: "auth" });
        const payloadRecord =
          err instanceof ApiError &&
          err.payload &&
          typeof err.payload === "object" &&
          !Array.isArray(err.payload)
            ? (err.payload as Record<string, unknown>)
            : normalized.details &&
                typeof normalized.details === "object" &&
                !Array.isArray(normalized.details)
              ? (normalized.details as Record<string, unknown>)
              : null;

        const rawMessage =
          typeof payloadRecord?.message === "string"
            ? payloadRecord.message.trim()
            : "";
        const rawErrors =
          typeof payloadRecord?.errors === "string"
            ? payloadRecord.errors.trim()
            : "";

        const messageLower = rawMessage.toLowerCase();
        const errorsLower = rawErrors.toLowerCase();

        // `errors` selects placement only. User-facing copy always comes from `message`
        // when present; fall back to `errors` body when `message` is empty or API uses
        // sentinel values with prose only in `errors`.
        const isBareSentinelMessage =
          Boolean(rawMessage) &&
          rawMessage.length < 48 &&
          /^(locked|failed)$/i.test(rawMessage.trim());

        const displayText =
          (rawMessage && !isBareSentinelMessage ? rawMessage : "") ||
          rawErrors ||
          rawMessage ||
          appErrorMessage(normalized, { scope: "auth" });

        const placementBanner =
          errorsLower === "locked" ||
          // Legacy payloads: message "Locked" plus prose in errors (errors not a placement token).
          (!["locked", "failed"].includes(errorsLower) &&
            messageLower === "locked" &&
            Boolean(rawErrors));

        setLockedAccountBanner("");
        setSubmitError("");

        const isCredentialFailure =
          errorsLower === "failed" || messageLower === "failed";

        if (isCredentialFailure) {
          // Credential mismatch should be shown under password; email format errors
          // are handled separately by validateEmailField ("Please enter a valid email ID").
          setPasswordError(true);
          setPasswordErrorMessage("Incorrect Email ID Or Password");
        } else if (placementBanner) {
          setLockedAccountBanner(displayText);
        } else {
          setSubmitError(displayText);
        }
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!validateEmailField(email, false)) return;
    if (!validatePasswordField(password, false, false)) return;

    setIsSubmitting(true);
    try {
      const signupRes = await auth.signup(email, password);
      const userId = signupRes.data?.session.userId;

      if (!userId) {
        throw new Error("Unable to complete signup. Please try again.");
      }

      notify.success("Verification email sent. Please check your inbox.");
      // Defer initialization to onboarding submit.
      if (typeof window !== "undefined") {
        const accessToken = signupRes.data?.session.accessToken;
        const refreshToken = signupRes.data?.session.refreshToken;
        if (accessToken) {
          sessionBoundary.auth.login({
            accessToken,
            refreshToken: refreshToken ?? null,
            tokenType: "email",
          });
        }
        sessionBoundary.auth.setAuthFlow("signup");
        setUser({ userId, email: email ?? null });
      }
      router.push(`/email-verification?email=${encodeURIComponent(email)}`);
    } catch (err: unknown) {
      const normalized = toAppError(err, { scope: "auth" });
      if (normalized.code === "auth_profile_incomplete") {
        const userId =
          typeof normalized.details?.userId === "string"
            ? normalized.details.userId
            : null;
        const email =
          typeof normalized.details?.email === "string"
            ? normalized.details.email
            : null;
        if (userId && typeof window !== "undefined") {
          setUser({ userId, email });
          notifyKey("auth.signup.accountExists.completeProfile");
          router.push(
            `/email-verification?email=${encodeURIComponent(email || "")}`,
          );
          setIsSubmitting(false);
          return;
        }
      }

      setSubmitError(appErrorMessage(normalized, { scope: "auth" }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setEmail(value);
    validateEmailField(value, true);
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setPassword(value);
    validatePasswordField(value, !isSignup, true);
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
  const isSignupExitGateValid = isSignup
    ? passesPasswordExitGate(password)
    : true;
  const ssoIconWrapClassName =
    "flex h-[18px] w-[18px] shrink-0 items-center justify-center";
  const googleIconClassName = "h-[16px] w-[16px]";
  const appleIconClassName = "h-[22px] w-[22px]";
  const githubIconClassName = "h-[22px] w-[22px]";

  return (
    <div className="mx-auto w-full min-w-0 max-w-[420px] px-0">
      {/* Title */}
      <h1 className="mb-8 text-center font-[var(--font-family-display)] text-[var(--n0-text-primary)] text-[clamp(30px,6vw,42px)] leading-[1.08] tracking-[-0.8px] [@media(max-height:820px)]:mb-4 [@media(max-height:820px)]:text-[clamp(24px,4.8vw,34px)] [@media(max-height:700px)]:mb-3">
        {isSignup ? (
          <span className="font-medium [font-family:var(--font-family-display)]">
            Create your account
          </span>
        ) : (
          <span className="font-medium [font-family:var(--font-family-display)]">
            Log in to Nzero
          </span>
        )}
      </h1>

      <div className="flex flex-col gap-4 sm:gap-[18px] [@media(max-height:820px)]:gap-3">
        <div className="grid min-w-0 grid-cols-1 gap-3.5 min-[420px]:grid-cols-2 sm:gap-4 [@media(max-height:820px)]:gap-3">
          <Button
            variant="secondary"
            className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0 [@media(max-height:820px)]:h-11"
            onClick={() => handleOAuth("google")}
            disabled={oauthLoading === "google" || isSubmitting}
          >
            {oauthLoading === "google" ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            ) : (
              <span className={ssoIconWrapClassName}>
                <Image
                  src={assetPath("/assets/Google.png")}
                  alt="Google"
                  width={16}
                  height={16}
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
            className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0 [@media(max-height:820px)]:h-11"
            // Apple OAuth isn't wired up yet, but we still want the button
            // to match Google/GitHub's disabled visual state while any other
            // auth flow is in progress — otherwise it looks like it's the
            // only usable action when the rest of the form is busy.
            disabled={isSubmitting || oauthLoading !== null}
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
          className="home-pill auth-modal-sso-btn h-12 w-full min-w-0 shrink-0 [@media(max-height:820px)]:h-11"
          onClick={() => handleOAuth("github")}
          disabled={oauthLoading === "github" || isSubmitting}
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

        {showEmailSection && (
          <>
            <div
              className="my-0.5 h-px w-full shrink-0 bg-[#c6d0d8]/60 sm:my-1"
              role="separator"
              aria-hidden
            />

            {/* Email Section */}
            <div className="space-y-4 sm:space-y-5 [@media(max-height:820px)]:space-y-3">
              <div
                className={`grid overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  !isSignup && lockedAccountBanner
                    ? "grid-rows-[1fr] opacity-100 translate-y-0"
                    : "grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
                }`}
                aria-hidden={!(!isSignup && lockedAccountBanner)}
              >
                <div className="overflow-hidden">
                  <div
                    role="alert"
                    className="rounded-[12px] border border-[rgba(211,40,34,0.38)] bg-[rgba(255,245,245,0.92)] px-3 py-2.5 sm:rounded-[14px] sm:px-3.5 sm:py-3"
                  >
                    <div className="flex items-start gap-2 text-left">
                      <OctagonAlert
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span
                        key={lockedAccountBanner}
                        className="auth-feedback-text-fade min-w-0 flex-1 text-[12px] leading-snug text-[var(--n0-text-danger)] sm:text-[13px]"
                      >
                        {lockedAccountBanner}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="text-[14px] font-medium text-[var(--n0-text-primary)] sm:text-[16px]"
                >
                  Email ID
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  maxLength={isSignup ? SIGNUP_EMAIL_MAX_LENGTH : undefined}
                  placeholder="johndave@email.com"
                  className={`h-11 rounded-[12px] border bg-white px-3.5 text-[15px] shadow-none sm:h-[50px] sm:rounded-[16px] sm:px-4 sm:text-[16px] [@media(max-height:820px)]:h-10 ${
                    emailError
                      ? "border-[var(--n0-text-danger)] focus-visible:ring-[var(--n0-text-danger)]"
                      : "border-[var(--n0-border-primary)]"
                  }`}
                />
                <div
                  className={`grid overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    emailError && emailErrorMessage
                      ? "mt-1 grid-rows-[1fr] opacity-100 translate-y-0"
                      : "mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
                  }`}
                  aria-hidden={!(emailError && emailErrorMessage)}
                >
                  <div className="overflow-hidden">
                    <div
                      role="alert"
                      className="flex items-center gap-1 text-[11px] leading-snug text-[var(--n0-text-danger)] sm:text-[12px]"
                    >
                      <OctagonAlert
                        className="h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span
                        key={emailErrorMessage}
                        className="auth-feedback-text-fade"
                      >
                        {emailErrorMessage}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="text-[14px] font-medium text-[var(--n0-text-primary)] sm:text-[16px]"
                >
                  Password
                </label>
                <PasswordInput
                  id="password"
                  value={password}
                  onChange={handlePasswordChange}
                  placeholder="Enter Password"
                  error={passwordError}
                  className="h-11 rounded-[12px] border border-[var(--n0-border-primary)] bg-white px-3.5 text-[15px] shadow-none sm:h-[50px] sm:rounded-[16px] sm:px-4 sm:text-[16px] [@media(max-height:820px)]:h-10"
                />
                <div
                  className={`grid overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    passwordError && passwordErrorMessage
                      ? "mt-1 grid-rows-[1fr] opacity-100 translate-y-0"
                      : "mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
                  }`}
                  aria-hidden={!(passwordError && passwordErrorMessage)}
                >
                  <div className="overflow-hidden">
                    <div
                      role="alert"
                      className="flex items-center gap-1 text-[11px] leading-snug text-[var(--n0-text-danger)] sm:text-[12px]"
                    >
                      <OctagonAlert
                        className="h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                        strokeWidth={2}
                        aria-hidden
                      />
                      <span
                        key={passwordErrorMessage}
                        className="auth-feedback-text-fade"
                      >
                        {passwordErrorMessage}
                      </span>
                    </div>
                  </div>
                </div>
                <PasswordRequirementsMessage
                  requirements={passwordRequirements}
                  showRequirements={
                    isSignup &&
                    ((passwordError && !passwordErrorMessage) ||
                      password.length > 0)
                  }
                  hasError={passwordError && !passwordErrorMessage}
                  isEmpty={password.length === 0}
                  passwordValue={password}
                />
                {!isSignup && (
                  <div className="text-right">
                    <Link
                      href="/forgot-password"
                      className="text-[13px] text-[#0066FF] hover:underline sm:text-[14px]"
                    >
                      Forgot password?
                    </Link>
                  </div>
                )}
              </div>

              {/* Continue/Create Account Button */}
              <Button
                onClick={handleContinue}
                variant="primary"
                size="default"
                className="mt-1 h-11 w-full rounded-[999px] text-[14px] font-medium sm:h-12 sm:text-[16px] [@media(max-height:820px)]:h-10"
                disabled={
                  isSubmitting ||
                  (isSignup && (!email.trim() || !isSignupExitGateValid))
                }
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Please wait...
                  </span>
                ) : !isSignup ? (
                  "Continue"
                ) : (
                  "Create Account"
                )}
              </Button>
              <div
                className={`grid overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  submitError
                    ? "mt-2 grid-rows-[1fr] opacity-100 translate-y-0"
                    : "mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
                }`}
                aria-hidden={!submitError}
              >
                <div className="overflow-hidden">
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-left text-sm leading-5 text-[var(--n0-text-danger)]"
                  >
                    <OctagonAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--n0-text-danger)]"
                      strokeWidth={2}
                      aria-hidden
                    />
                    <span
                      key={submitError}
                      className="auth-feedback-text-fade min-w-0 flex-1 break-words whitespace-normal"
                    >
                      {submitError}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="mt-5 text-center text-[14px] sm:mt-6 sm:text-[16px] [@media(max-height:820px)]:mt-3">
        {isSignup ? (
          <>
            <span className="text-[var(--n0-text-secondary)]">
              Already have an account?{" "}
            </span>
            <Button
              asChild
              variant="link"
              className="h-auto p-0 font-semibold text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)]"
            >
              <Link href="/login" replace scroll={false}>
                Log In
              </Link>
            </Button>
          </>
        ) : (
          <>
            <span className="text-[var(--n0-text-secondary)]">
              New To N-Zero?{" "}
            </span>
            <Button
              asChild
              variant="link"
              className="h-auto p-0 font-semibold text-[var(--n0-text-primary)] underline hover:text-[var(--n0-text-strong)]"
            >
              <Link href="/signup" replace scroll={false}>
                Create account
              </Link>
            </Button>
          </>
        )}
      </div>

      {/* Terms of Service - Only for signup */}
      {isSignup && showEmailSection && (
        <div className="mt-4 px-1 text-center text-[11px] leading-[1.35] text-[var(--n0-text-secondary)] sm:text-[12px] [@media(max-height:820px)]:mt-2">
          By continuing, you agree to the{" "}
          <Link
            href="/terms-of-service"
            className="text-[var(--n0-text-secondary)]"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/" className="text-[var(--n0-text-secondary)]">
            Privacy Policy
          </Link>
          .
        </div>
      )}
    </div>
  );
}
