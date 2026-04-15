import {
  getUnmetRequirementsText,
  PasswordRequirements as PasswordRequirementsType,
} from "@/lib/validation";
import { OctagonAlert } from "lucide-react";

interface PasswordRequirementsProps {
  requirements: PasswordRequirementsType;
  showRequirements: boolean;
  hasError?: boolean;
  isEmpty?: boolean;
  passwordValue?: string;
}

export function PasswordRequirementsMessage({
  requirements,
  showRequirements,
  hasError = false,
  isEmpty = false,
  passwordValue = "",
}: PasswordRequirementsProps) {
  if (!showRequirements) return null;

  const text = getUnmetRequirementsText(requirements, hasError, isEmpty);
  const metCount = [
    requirements.hasMinLength,
    requirements.hasUppercase,
    requirements.hasLowercase,
    requirements.hasSpecialChar,
  ].filter(Boolean).length;
  const strengthLevel = hasError || passwordValue.length === 0 ? "weak" : metCount <= 2 ? "fair" : "good";
  const strengthLabel = strengthLevel === "weak" ? "Weak" : strengthLevel === "fair" ? "Fair" : "Good";
  const filledSegments = strengthLevel === "weak" ? 1 : strengthLevel === "fair" ? 2 : 3;
  const strengthColor =
    strengthLevel === "weak" ? "bg-[#D32822]" : strengthLevel === "fair" ? "bg-[#CF9B1C]" : "bg-[#41B883]";
  const helperText =
    strengthLevel === "good" && !text
      ? "Password meets all security requirements"
      : text
      ? `Password must contain ${text}`
      : "";
  const helperTextClass =
    strengthLevel === "weak"
      ? "text-[#B43531]"
      : strengthLevel === "fair"
      ? "text-[var(--n0-text-secondary)]"
      : "text-[#5F7D71]";

  if (!helperText) return null;

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center gap-1.5">
        {[0, 1, 2, 3].map((segment) => (
          <span
            key={segment}
            className={`h-1.5 w-full rounded-full ${
              segment < filledSegments ? strengthColor : "bg-[var(--n0-border-primary)]"
            }`}
          />
        ))}
        <span className="ml-2 min-w-[36px] text-[14px] font-medium text-[var(--n0-text-primary)]">
          {strengthLabel}
        </span>
      </div>
      <div
        className={`flex items-start gap-1 ${helperTextClass}`}
        role={strengthLevel === "weak" ? "alert" : undefined}
      >
        {strengthLevel === "weak" ? (
          <OctagonAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
        ) : null}
        <p className="text-[12px] leading-relaxed">{helperText}</p>
      </div>
    </div>
  );
}

