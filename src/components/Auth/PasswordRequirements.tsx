import {
  getUnmetRequirementsText,
  PasswordRequirements as PasswordRequirementsType,
} from "@/lib/validation";

interface PasswordRequirementsProps {
  requirements: PasswordRequirementsType;
  showRequirements: boolean;
  hasError?: boolean;
  isEmpty?: boolean;
}

export function PasswordRequirementsMessage({
  requirements,
  showRequirements,
  hasError = false,
  isEmpty = false,
}: PasswordRequirementsProps) {
  if (!showRequirements) return null;

  const text = getUnmetRequirementsText(requirements, hasError, isEmpty);
  if (!text) return null;

  return (
    <p
      className={`text-[clamp(0.688rem,2.5vw,0.75rem)] mt-1 leading-relaxed ${
        hasError ? "text-red-500" : "text-[var(--n0-text-secondary)]"
      }`}
    >
      Password must contain {text}
    </p>
  );
}

