import zxcvbn from "zxcvbn";
import {
  getPasswordRequirements,
  type PasswordStrength,
} from "@/lib/validation";

export function passesPasswordExitGate(pwd: string): boolean {
  const requirements = getPasswordRequirements(pwd);
  const score = zxcvbn(pwd || "").score;
  return (
    requirements.hasMinLength &&
    requirements.hasUppercase &&
    requirements.hasLowercase &&
    requirements.hasNumber &&
    requirements.hasSpecialChar &&
    score >= 2
  );
}

export function getPasswordStrength(password: string): PasswordStrength {
  const score = zxcvbn(password || "").score;

  if (score <= 1) {
    return { score, level: "weak" };
  }
  if (score === 2) {
    return { score, level: "fair" };
  }
  if (score === 3) {
    return { score, level: "good" };
  }
  return { score, level: "strong" };
}
