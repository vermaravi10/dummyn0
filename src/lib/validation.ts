import zxcvbn from "zxcvbn";

export interface PasswordRequirements {
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
}

export type PasswordStrengthLevel = "weak" | "fair" | "good" | "strong";

export interface PasswordStrength {
  score: number;
  level: PasswordStrengthLevel;
}

/**
 * Validates email format and checks for spaces
 * @param email - Email string to validate
 * @returns true if email is valid, false otherwise
 */
export function validateEmail(email: string): boolean {
  // Check for spaces (leading, trailing, or in between)
  if (email.includes(" ") || email.trim() !== email) {
    return false;
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Gets password requirements status
 * @param pwd - Password string to check
 * @returns Object with boolean flags for each requirement
 */
export function getPasswordRequirements(pwd: string): PasswordRequirements {
  return {
    hasMinLength: pwd.length >= 8,
    hasUppercase: /[A-Z]/.test(pwd),
    hasLowercase: /[a-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
    hasSpecialChar: /[!@#$%^&*]/.test(pwd),
  };
}

/**
 * Validates if password meets all requirements
 * @param pwd - Password string to validate
 * @returns true if password meets all requirements, false otherwise
 */
export function validatePassword(pwd: string): boolean {
  const requirements = getPasswordRequirements(pwd);
  return (
    requirements.hasMinLength &&
    requirements.hasUppercase &&
    requirements.hasLowercase &&
    requirements.hasNumber &&
    requirements.hasSpecialChar
  );
}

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

/**
 * Calculates password strength score based on character class coverage.
 * Score range: 0-4 (uppercase, lowercase, number, special character).
 */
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

/**
 * Generates human-readable text for unmet password requirements
 * @param requirements - Password requirements object
 * @param showAllIfEmpty - Whether to show all requirements if password is empty
 * @param isEmpty - Whether the password is currently empty
 * @returns Formatted string of unmet requirements
 */
export function getUnmetRequirementsText(
  requirements: PasswordRequirements,
  showAllIfEmpty: boolean = false,
  isEmpty: boolean = false
): string {
  // If password is empty and we want to show all requirements
  if (showAllIfEmpty && isEmpty) {
    return "8+ characters with a uppercase, a lowercase, a number and a special character ex. !@#$";
  }

  const unmetRequirements = [
    !requirements.hasMinLength && "8+ characters",
    !requirements.hasUppercase && "a uppercase",
    !requirements.hasLowercase && "a lowercase",
    !requirements.hasNumber && "a number",
    !requirements.hasSpecialChar && "a special character ex. !@#$",
  ].filter(Boolean) as string[];

  if (unmetRequirements.length === 0) return "";
  if (unmetRequirements.length === 1) return unmetRequirements[0];

  const allButLast = unmetRequirements.slice(0, -1).join(", ");
  const last = unmetRequirements[unmetRequirements.length - 1];
  return `${allButLast} and ${last}`;
}
