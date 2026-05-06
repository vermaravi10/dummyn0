import { PasswordRequirements as PasswordRequirementsType } from "@/lib/validation";
import { getPasswordStrength } from "@/lib/password-strength";
import { OctagonAlert } from "lucide-react";

interface PasswordRequirementsProps {
  requirements: PasswordRequirementsType;
  showRequirements: boolean;
  hasError?: boolean;
  isEmpty?: boolean;
  passwordValue?: string;
}

export function PasswordRequirementsMessage({
  requirements: _requirements,
  showRequirements,
  hasError = false,
  isEmpty = false,
  passwordValue = "",
}: PasswordRequirementsProps) {
  const strength = getPasswordStrength(passwordValue);
  const requirements = _requirements;
  const hasAllCompositionRules =
    requirements.hasMinLength &&
    requirements.hasUppercase &&
    requirements.hasLowercase &&
    requirements.hasNumber &&
    requirements.hasSpecialChar;

  // Product requirement: "Meets all requirements" must only appear once
  // composition rules are fully satisfied. So we clamp display strength to
  // weak/fair until all composition checks pass.
  const strengthLevel =
    hasError || isEmpty || passwordValue.length === 0
      ? "weak"
      : hasAllCompositionRules
        ? strength.level
        : strength.score <= 1
          ? "weak"
          : "fair";
  const normalizedStrengthLabel =
    strengthLevel === "weak"
      ? "Weak"
      : strengthLevel === "fair"
        ? "Fair"
        : strengthLevel === "good"
          ? "Good"
          : "Strong";
  const filledSegments =
    strengthLevel === "weak"
      ? 1
      : strengthLevel === "fair"
        ? 2
        : strengthLevel === "good"
          ? 3
          : 4;
  const strengthColor =
    strengthLevel === "weak"
      ? "bg-[#D32822]"
      : strengthLevel === "fair"
        ? "bg-[#CF9B1C]"
        : "bg-[#41B883]";
  const helperText = (() => {
    const missingRequirements: string[] = [];
    if (!requirements.hasMinLength)
      missingRequirements.push("at least 8 characters");
    if (!requirements.hasUppercase)
      missingRequirements.push("uppercase letter");
    if (!requirements.hasLowercase)
      missingRequirements.push("lowercase letter");
    if (!requirements.hasNumber) missingRequirements.push("number");
    if (!requirements.hasSpecialChar)
      missingRequirements.push("special character like !@#$");

    const missingText =
      missingRequirements.length > 1
        ? `${missingRequirements.slice(0, -1).join(", ")}, and ${missingRequirements[missingRequirements.length - 1]}`
        : (missingRequirements[0] ?? "");

    if (strengthLevel === "weak") {
      return missingText ? `Password must contain ${missingText}` : "";
    }
    if (strengthLevel === "fair") {
      return missingText
        ? `Password must contain ${missingText}`
        : "Make it less predictable by avoiding common words, sequences, or repeats";
    }
    if (strengthLevel === "good") {
      return "Password meets all security requirements";
    }
    if (strengthLevel === "strong") {
      return "Great! Password is very well protected";
    }
    return "";
  })();
  const helperTextClass =
    strengthLevel === "weak"
      ? "text-[#B43531]"
      : strengthLevel === "fair"
        ? "text-[var(--n0-text-secondary)]"
        : "text-[#5F7D71]";

  return (
    <div
      className={`grid overflow-hidden transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        showRequirements
          ? "mt-2 grid-rows-[1fr] opacity-100 translate-y-0"
          : "mt-0 grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
      }`}
      aria-hidden={!showRequirements}
    >
      <div className="overflow-hidden">
        <div className="space-y-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              {[0, 1, 2, 3].map((segment) => (
                <span
                  key={segment}
                  className={`h-1.5 min-w-0 flex-1 rounded-full ${
                    segment < filledSegments
                      ? strengthColor
                      : "bg-[var(--n0-border-primary)]"
                  }`}
                />
              ))}
            </div>
            <span
              key={normalizedStrengthLabel}
              className="auth-feedback-text-fade shrink-0 whitespace-nowrap text-[14px] font-medium text-[var(--n0-text-primary)]"
            >
              {normalizedStrengthLabel}
            </span>
          </div>
          {helperText ? (
            <div
              className={`flex items-start gap-1 ${helperTextClass}`}
              role={strengthLevel === "weak" ? "alert" : undefined}
            >
              {strengthLevel === "weak" ? (
                <OctagonAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  strokeWidth={2}
                  aria-hidden
                />
              ) : null}
              <p
                key={helperText}
                className="auth-feedback-text-fade text-[12px] leading-relaxed"
              >
                {helperText}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
