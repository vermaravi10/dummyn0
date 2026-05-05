import type { Session } from "@/lib/api/auth";

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

export const isEmailVerifiedPayload = (payload: unknown): boolean => {
  const record = asRecord(payload);
  if (!record) return false;

  const userMetadata = asRecord(record.user_metadata);
  return Boolean(
    record.is_email_verified ??
      record.isEmailVerified ??
      record.email_confirmed_at ??
      userMetadata?.email_verified,
  );
};

export const isSessionEmailVerified = (
  session: Session | null | undefined,
): boolean => isEmailVerifiedPayload(session?.profile ?? null);

export const getSessionEmail = (session: Session | null | undefined): string => {
  const profileEmail = session?.profile?.email;
  if (typeof profileEmail === "string" && profileEmail.trim().length > 0) {
    return profileEmail.trim();
  }
  const sessionEmail = session?.email;
  if (typeof sessionEmail === "string" && sessionEmail.trim().length > 0) {
    return sessionEmail.trim();
  }
  return "";
};
