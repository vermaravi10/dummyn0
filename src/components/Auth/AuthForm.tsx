"use client";

import { PasswordRequirementsMessage } from "@/components/Auth/PasswordRequirements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  getPasswordRequirements,
  validateEmail,
  validatePassword,
} from "@/lib/validation";
import Image from "next/image";
import { assetPath } from "@/lib/assetPath";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth } from "@/lib/auth/auth-service";
import { ApiError } from "@/lib/api/client";
import { notify } from "@/lib/notify";
import { Loader2 } from "lucide-react";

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
  const router = useRouter();
  const [currentMode, setCurrentMode] = useState<"login" | "signup">(mode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [step, setStep] = useState<"email" | "password">("email");
  const [emailError, setEmailError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null
  );
  const isSignup = currentMode === "signup";

  // Reset step when mode changes
  useEffect(() => {
    setStep("email");
    setPassword("");
    setEmailError(false);
    setEmailErrorMessage("");
    setPasswordError(false);
    setPasswordErrorMessage("");
    setSubmitError("");
    setIsSubmitting(false);
  }, [currentMode]);

  const passwordRequirements = getPasswordRequirements(password);

  const handleModeChange = (newMode: "login" | "signup") => {
    setCurrentMode(newMode);
    router.push(newMode === "signup" ? "/signup" : "/login");
  };

  const validateEmailField = () => {
    if (!email.trim()) {
      setEmailError(true);
      setEmailErrorMessage("Please enter an email ID");
      return false;
    }
    if (!validateEmail(email)) {
      setEmailError(true);
      setEmailErrorMessage("Please enter a valid email ID");
      return false;
    }
    setEmailError(false);
    setEmailErrorMessage("");
    return true;
  };

  const validatePasswordField = (isLoginFlow: boolean) => {
    if (!password) {
      setPasswordError(true);
      setPasswordErrorMessage("Please enter a password");
      return false;
    }
    if (!isLoginFlow && !validatePassword(password)) {
      setPasswordError(true);
      setPasswordErrorMessage("");
      return false;
    }
    setPasswordError(false);
    setPasswordErrorMessage("");
    return true;
  };

  const getReadableError = (err: unknown) => {
    if (err instanceof ApiError) {
      const payload = err.payload as any;
      if (payload?.code === "email_not_confirmed") {
        return "Please verify your email before logging in.";
      }
      const candidate = payload?.message || payload?.error || err.message;
      return typeof candidate === "string"
        ? candidate
        : "Something went wrong. Please try again.";
    }
    if (err instanceof Error) return err.message;
    return "Something went wrong. Please try again.";
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthLoading) return;
    setSubmitError("");
    setOauthLoading(provider);
    try {
      const site = typeof window !== "undefined" ? window.location.origin : "";
      const redirectTo = isSignup ? `${site}/on-boarding` : `${site}/`;
      const res = await auth.oauthLogin(provider, redirectTo);
      const url = (res as any)?.data?.url;
      if (!url) {
        throw new Error("Unable to start OAuth flow.");
      }
      window.location.href = url;
    } catch (err) {
      setSubmitError(getReadableError(err));
    } finally {
      setOauthLoading(null);
    }
  };

  const handleContinue = async () => {
    if (isSubmitting) return;
    setSubmitError("");

    if (!isSignup) {
      const validEmail = validateEmailField();
      const validPassword = validatePasswordField(true);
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
          localStorage.setItem("n0_user_id", userId);
          if (email) localStorage.setItem("n0_user_email", email ?? "");
          if (accessToken) localStorage.setItem("n0_access_token", accessToken);
          if (refreshToken)
            localStorage.setItem("n0_refresh_token", refreshToken ?? "");
          localStorage.setItem("n0_token_type", "email");
          if (session?.profile?.full_name) {
            localStorage.setItem("n0_user_name", session.profile.full_name);
          } else {
            localStorage.removeItem("n0_user_name");
          }
          if (session?.workspaceName) {
            localStorage.setItem("n0_workspace_name", session.workspaceName);
          }
          window.dispatchEvent(new Event("n0-auth-changed"));
        }

        notify.success("Logged in successfully.");
        const needsOnboarding = !session?.profile?.full_name;
        router.push(needsOnboarding ? "/on-boarding" : "/");
      } catch (err: unknown) {
        setSubmitError(getReadableError(err));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (step === "email") {
      if (validateEmailField()) {
        setStep("password");
      }
      return;
    }

    if (!validateEmailField()) return;
    if (!validatePasswordField(false)) return;

    setIsSubmitting(true);
    try {
      const signupRes = await auth.signup(email, password);
      const userId = signupRes.data?.session.userId;

      if (!userId) {
        throw new Error("Unable to complete signup. Please try again.");
      }

      // Persist session details locally for onboarding; initialization happens on onboarding submit.
      if (typeof window !== "undefined") {
        localStorage.setItem("n0_user_id", userId);
        if (email) localStorage.setItem("n0_user_email", email ?? "");
        const accessToken = signupRes.data?.session.accessToken;
        const refreshToken = signupRes.data?.session.refreshToken;
        if (accessToken) localStorage.setItem("n0_access_token", accessToken);
        if (refreshToken)
          localStorage.setItem("n0_refresh_token", refreshToken ?? "");
      }

      notify.success("Signup successful. Please complete your profile.");
      // Defer initialization to onboarding submit.
      if (typeof window !== "undefined") {
        const accessToken = signupRes.data?.session.accessToken;
        const refreshToken = signupRes.data?.session.refreshToken;
        if (accessToken) localStorage.setItem("n0_access_token", accessToken);
        if (refreshToken)
          localStorage.setItem("n0_refresh_token", refreshToken ?? "");
        localStorage.setItem("n0_token_type", "email");
        window.dispatchEvent(new Event("n0-auth-changed"));
      }
      router.push("/on-boarding");
    } catch (err: unknown) {
      // Handle existing user flows
      if (err instanceof ApiError) {
        const payload = err.payload as any;
        if (payload?.code === "profile_incomplete" && payload?.userId) {
          if (typeof window !== "undefined") {
            localStorage.setItem("n0_user_id", payload.userId);
            if (payload.email)
              localStorage.setItem("n0_user_email", payload.email);
          }
          notify.success(
            "Account already exists. Please complete your profile."
          );
          router.push("/on-boarding");
          setIsSubmitting(false);
          return;
        }
        if (payload?.code === "user_exists") {
          notify.error("Account already exists. Please log in.");
          router.push("/login");
          setIsSubmitting(false);
          return;
        }
      }

      const message = getReadableError(err);
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    setEmailError(false);
    setEmailErrorMessage("");
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setPasswordError(false);
    setPasswordErrorMessage("");
  };

  return (
    <div className="w-full max-w-[440px] mx-auto px-4 sm:px-0">
      {/* Title */}
      <h1 className="text-[#192028] text-center font-stackSans text-[clamp(20px,5vw,24px)] sm:text-[clamp(24px,5vw,28px)] leading-normal tracking-[-0.4px] mb-[clamp(1.25rem,4vh,1.5rem)]">
        {isSignup ? (
          <span className="font-medium">Create your N-Zero account</span>
        ) : (
          <>
            <span className="font-bold">Log in </span>
            <span className="font-medium">to N-Zero</span>
          </>
        )}
      </h1>

      <div className="flex flex-col gap-[clamp(0.75rem,2.5vh,1rem)]">
        {/* Google */}
        <Button
          variant="outline"
          className="w-full"
          onClick={() => handleOAuth("google")}
          disabled={oauthLoading === "google" || isSubmitting}
        >
          {oauthLoading === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Image
              src={assetPath("/n0/ui/assets/Google.png")}
              alt="Google"
              width={20}
              height={20}
              className="w-[clamp(1rem,4vw,1.25rem)] h-[clamp(1rem,4vw,1.25rem)] flex-shrink-0"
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
          disabled={oauthLoading === "github" || isSubmitting}
        >
          {oauthLoading === "github" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Image
              src={assetPath("/n0/ui/assets/Github.svg")}
              alt="Github"
              width={20}
              height={20}
              className="w-[clamp(1.125rem,4.5vw,1.5rem)] h-[clamp(1.125rem,4.5vw,1.5rem)] flex-shrink-0"
            />
          )}
          <span className="truncate">
            {isSignup ? "Create with Github" : "Log in with Github"}
          </span>
        </Button>

        {/* Apple and Zoho in row */}
        <div className="grid grid-cols-2 gap-[clamp(0.75rem,2.5vw,1rem)]">
          <Button variant="outline" className="w-full">
            <Image
              src={assetPath("/n0/ui/assets/Apple.svg")}
              alt="Apple"
              width={20}
              height={20}
              className="w-[clamp(1.25rem,5vw,1.5rem)] h-[clamp(1.25rem,5vw,1.5rem)] flex-shrink-0"
              style={{
                width: isMobile ? "1.25rem" : "1.5rem",
                height: isMobile ? "1.25rem" : "1.5rem",
              }}
            />
            <span className="whitespace-nowrap">
              {isMobile
                ? "Apple"
                : isSignup
                ? "Create with Apple"
                : "Log in with Apple"}
            </span>
          </Button>

          <Button variant="outline" className="w-full">
            <Image
              src={assetPath("/n0/ui/assets/zoho_logo.svg")}
              alt="Zoho"
              width={20}
              height={20}
              className="w-[clamp(1.5rem,6vw,2rem)] h-[clamp(1.5rem,6vw,2rem)] flex-shrink-0"
              style={{
                width: isMobile ? "1.5rem" : "2rem",
                height: isMobile ? "1.5rem" : "2rem",
              }}
            />
            <span className="whitespace-nowrap">
              {isMobile
                ? "Zoho"
                : isSignup
                ? "Create with Zoho"
                : "Log in with Zoho"}
            </span>
          </Button>
        </div>

        {showEmailSection && (
          <>
            {/* Divider */}
            <div className="relative my-[clamp(0.75rem,2.5vh,1rem)]">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#E8E8E8]"></div>
              </div>
            </div>

            {/* Email Section */}
            <div className="space-y-[clamp(1rem,3.5vh,1.25rem)]">
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028]"
                >
                  Email ID
                </label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="Enter Email ID"
                  className={`h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)] ${
                    emailError
                      ? "border-red-500 focus-visible:ring-red-500"
                      : "border-[#E5E7EB]"
                  }`}
                />
                {emailError && emailErrorMessage && (
                  <p className="text-[clamp(0.688rem,2.5vw,0.75rem)] text-red-500 mt-1">
                    {emailErrorMessage}
                  </p>
                )}
              </div>

              {/* Password field - shown immediately for login, after email step for signup */}
              {(!isSignup || step === "password") && (
                <div className="space-y-2">
                  <label
                    htmlFor="password"
                    className="text-[clamp(0.875rem,3.5vw,1rem)] font-medium text-[#192028]"
                  >
                    Password
                  </label>
                  <PasswordInput
                    id="password"
                    value={password}
                    onChange={handlePasswordChange}
                    placeholder="Enter Password"
                    error={passwordError}
                    className="h-[clamp(2.75rem,6vh,3rem)] rounded-[clamp(0.5rem,2vw,0.75rem)] border text-[clamp(0.813rem,3vw,1rem)]"
                  />
                  {/* Password Error Message - for empty password */}
                  {passwordError && passwordErrorMessage && (
                    <p className="text-[clamp(0.688rem,2.5vw,0.75rem)] text-red-500 mt-1">
                      {passwordErrorMessage}
                    </p>
                  )}
                  {/* Password Requirements - only for signup */}
                  <PasswordRequirementsMessage
                    requirements={passwordRequirements}
                    showRequirements={
                      isSignup &&
                      step === "password" &&
                      ((passwordError && !passwordErrorMessage) ||
                        (password?.length > 0 && !validatePassword(password)))
                    }
                    hasError={passwordError && !passwordErrorMessage}
                    isEmpty={password.length === 0}
                  />
                  {/* Forgot Password Link - only for login */}
                  {!isSignup && (
                    <div className="text-right">
                      <Link
                        href="/forgot-password"
                        className="text-[clamp(0.75rem,3vw,0.875rem)] text-[#0066FF] hover:underline"
                      >
                        Forgot password?
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Continue/Create Account Button */}
              <Button
                onClick={handleContinue}
                variant="primary"
                size="default"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Please wait...
                  </span>
                ) : !isSignup ? (
                  "Continue"
                ) : step === "email" ? (
                  "Continue"
                ) : (
                  "Create Account"
                )}
              </Button>
              {submitError && (
                <p className="text-sm text-red-500 text-center">
                  {submitError}
                </p>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="text-center mt-[clamp(1.25rem,4vh,1.5rem)] text-[clamp(0.75rem,3vw,0.875rem)]">
        {isSignup ? (
          <>
            <span className="text-[#6A6E72]">Already have an account? </span>
            <Button
              variant="link"
              onClick={() => handleModeChange("login")}
              className="text-[#192028]  hover:text-[#435260] font-medium transition-colors p-0 h-auto"
            >
              Log In
            </Button>
          </>
        ) : (
          <>
            <span className="text-[#6A6E72]">New To N-Zero? </span>
            <Button
              variant="link"
              onClick={() => handleModeChange("signup")}
              className="text-[#192028] hover:text-[#435260] font-medium transition-colors p-0 h-auto"
            >
              Create account
            </Button>
          </>
        )}
      </div>

      {/* Terms of Service - Only for signup */}
      {isSignup && showEmailSection && (
        <div className="text-center mt-[clamp(1.5rem,5vh,2rem)] text-[clamp(0.688rem,2.5vw,0.75rem)] text-[#6A6E72] px-4">
          By continuing, you agree to the{" "}
          <Link
            href="/terms-of-service"
            className="text-[#192028] underline hover:text-[#435260]"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/privacy-policy"
            className="text-[#192028] underline hover:text-[#435260]"
          >
            Privacy Policy
          </Link>
          .
        </div>
      )}
    </div>
  );
}
