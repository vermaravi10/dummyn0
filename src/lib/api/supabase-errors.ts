import { ApiError } from "./client";

type SupabaseErrorPayload = {
  message?: string;
  error?: string;
  code?: string;
  details?: unknown;
  hint?: string;
};

const extractMessage = (payload: SupabaseErrorPayload | null, fallback: string) =>
  payload?.message || payload?.error || fallback;

const isUnauthorized = (status: number) => status === 401;

const isRlsViolation = (status: number, payload: SupabaseErrorPayload | null) => {
  if (status === 403) return true;
  const message = (payload?.message || payload?.error || "").toLowerCase();
  return (
    payload?.code === "42501" ||
    message.includes("row level security") ||
    message.includes("permission denied")
  );
};

const isStorageConflict = (status: number, payload: SupabaseErrorPayload | null) => {
  if (status === 409) return true;
  const message = (payload?.message || payload?.error || "").toLowerCase();
  return message.includes("already exists") || message.includes("duplicate");
};

const buildPayload = (
  payload: SupabaseErrorPayload | null,
  extra: Record<string, unknown>
) => ({
  ...(payload ?? {}),
  ...extra,
});

export const handleSupabaseRestError = (
  status: number,
  payload: SupabaseErrorPayload | null,
  context: string
): never => {
  if (isUnauthorized(status)) {
    throw new ApiError(status, "Unauthorized user", buildPayload(payload, { code: "unauthorized", context }));
  }
  if (isRlsViolation(status, payload)) {
    throw new ApiError(status, "RLS violation", buildPayload(payload, { code: "rls_violation", context }));
  }
  throw new ApiError(status, extractMessage(payload, "Request failed"), buildPayload(payload, { context }));
};

export const handleSupabaseStorageError = (
  status: number,
  payload: SupabaseErrorPayload | null,
  context: string
): never => {
  if (isUnauthorized(status)) {
    throw new ApiError(status, "Unauthorized user", buildPayload(payload, { code: "unauthorized", context }));
  }
  if (isRlsViolation(status, payload)) {
    throw new ApiError(status, "RLS violation", buildPayload(payload, { code: "rls_violation", context }));
  }
  if (isStorageConflict(status, payload)) {
    throw new ApiError(status, "Storage conflict", buildPayload(payload, { code: "storage_conflict", context }));
  }
  throw new ApiError(status, extractMessage(payload, "Upload failed"), buildPayload(payload, { context }));
};

export const withPartialFailure = (
  err: unknown,
  stage: string,
  completed: string[],
  message: string
): never => {
  if (err instanceof ApiError) {
    throw new ApiError(err.status, err.message, {
      ...(err.payload as Record<string, unknown> | undefined),
      code: (err.payload as any)?.code ?? "partial_failure",
      stage,
      completed,
    });
  }
  throw new ApiError(500, message, { code: "partial_failure", stage, completed });
};
