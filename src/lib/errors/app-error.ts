import { ApiError } from "@/lib/api/client";
import { msg, type MessageKey } from "@/lib/constants/messages";

export type ErrorScope =
  | "auth"
  | "workspace"
  | "project"
  | "api"
  | "network"
  | "runtime";

export type AppErrorCode =
  | "auth_email_not_confirmed"
  | "auth_profile_incomplete"
  | "auth_user_exists"
  | "auth_unauthorized"
  | "auth_forbidden"
  | "auth_session_expired"
  | "request_invalid"
  | "resource_not_found"
  | "storage_conflict"
  | "network_unavailable"
  | "request_aborted"
  | "server_unexpected"
  | "operation_partial_failure"
  | "unknown";

export interface AppError {
  code: AppErrorCode;
  scope: ErrorScope;
  retryable: boolean;
  message: string;
  details?: Record<string, unknown>;
  status?: number;
  cause?: unknown;
}

interface NormalizeOptions {
  scope?: ErrorScope;
}

const API_CODE_TO_APP_CODE: Record<string, AppErrorCode> = {
  email_not_confirmed: "auth_email_not_confirmed",
  profile_incomplete: "auth_profile_incomplete",
  user_exists: "auth_user_exists",
  unauthorized: "auth_unauthorized",
  rls_violation: "auth_forbidden",
  storage_conflict: "storage_conflict",
  partial_failure: "operation_partial_failure",
};

const APP_CODE_TO_MESSAGE_KEY: Partial<Record<AppErrorCode, MessageKey>> = {
  auth_email_not_confirmed: "error.auth.emailNotConfirmed",
  auth_profile_incomplete: "error.auth.userExists",
  auth_user_exists: "error.auth.userExists",
  auth_unauthorized: "error.auth.unauthorized",
  auth_forbidden: "error.auth.forbidden",
  auth_session_expired: "error.auth.sessionExpired",
  request_invalid: "error.request.invalid",
  resource_not_found: "error.resource.notFound",
  storage_conflict: "error.storage.conflict",
  network_unavailable: "error.network.unavailable",
  operation_partial_failure: "error.server.unexpected",
  request_aborted: "generic.retry.error",
  server_unexpected: "error.server.unexpected",
  unknown: "generic.retry.error",
};

const retryableCodes = new Set<AppErrorCode>([
  "network_unavailable",
  "server_unexpected",
  "request_aborted",
  "operation_partial_failure",
  "unknown",
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isAppError = (value: unknown): value is AppError => {
  if (!isRecord(value)) return false;
  return (
    typeof value.code === "string" &&
    typeof value.scope === "string" &&
    typeof value.retryable === "boolean" &&
    typeof value.message === "string"
  );
};

const extractPayloadCode = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;
  const code = payload.code;
  return typeof code === "string" ? code : null;
};

const extractPayloadMessage = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;
  const errorsValue = payload.errors;
  if (typeof errorsValue === "string" && errorsValue.trim().length > 0) {
    return errorsValue;
  }
  if (Array.isArray(errorsValue)) {
    const joined = errorsValue
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(" ");
    if (joined.length > 0) return joined;
  }
  if (isRecord(errorsValue)) {
    const nested = Object.values(errorsValue)
      .flatMap((value) =>
        Array.isArray(value)
          ? value
          : typeof value === "string"
            ? [value]
            : [],
      )
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .join(" ");
    if (nested.length > 0) return nested;
  }

  const message =
    typeof payload.message === "string" && payload.message.trim().length > 0
      ? payload.message
      : typeof payload.error === "string" && payload.error.trim().length > 0
        ? payload.error
        : null;
  return message;
};

const inferScopeFromCode = (
  code: AppErrorCode,
  fallback: ErrorScope = "runtime"
): ErrorScope => {
  if (code.startsWith("auth_")) return "auth";
  if (code === "storage_conflict") return "workspace";
  if (code === "network_unavailable") return "network";
  if (code === "request_invalid" || code === "resource_not_found") return "api";
  if (code === "server_unexpected") return "api";
  return fallback;
};

const mapStatusToCode = (status: number): AppErrorCode => {
  if (status === 400) return "request_invalid";
  if (status === 401) return "auth_unauthorized";
  if (status === 403) return "auth_forbidden";
  if (status === 404) return "resource_not_found";
  if (status === 409) return "storage_conflict";
  if (status >= 500) return "server_unexpected";
  return "unknown";
};

const mapApiError = (
  error: ApiError,
  options?: NormalizeOptions
): AppError => {
  const payloadCode = extractPayloadCode(error.payload);
  const payloadMessage = extractPayloadMessage(error.payload);
  const loweredMessage = (payloadMessage || error.message || "").toLowerCase();

  let code: AppErrorCode =
    (payloadCode && API_CODE_TO_APP_CODE[payloadCode]) || mapStatusToCode(error.status);

  if (code === "auth_unauthorized" && loweredMessage.includes("session expired")) {
    code = "auth_session_expired";
  }
  if (code === "auth_unauthorized" && loweredMessage.includes("no active session")) {
    code = "auth_session_expired";
  }

  const scope = options?.scope ?? inferScopeFromCode(code, "api");

  return {
    code,
    scope,
    retryable: retryableCodes.has(code),
    message: payloadMessage || error.message || msg("generic.retry.error"),
    details: isRecord(error.payload) ? error.payload : undefined,
    status: error.status,
    cause: error,
  };
};

const mapUnknownError = (error: unknown, options?: NormalizeOptions): AppError => {
  if (error instanceof Error) {
    const message = error.message || "";
    const lowered = message.toLowerCase();
    if (
      lowered.includes("failed to fetch") ||
      lowered.includes("networkerror") ||
      lowered.includes("network error")
    ) {
      return {
        code: "network_unavailable",
        scope: options?.scope ?? "network",
        retryable: true,
        message,
        cause: error,
      };
    }
    if (error.name === "AbortError") {
      return {
        code: "request_aborted",
        scope: options?.scope ?? "api",
        retryable: true,
        message: message || msg("generic.retry.error"),
        cause: error,
      };
    }
    return {
      code: "unknown",
      scope: options?.scope ?? "runtime",
      retryable: true,
      message: message || msg("generic.retry.error"),
      cause: error,
    };
  }

  return {
    code: "unknown",
    scope: options?.scope ?? "runtime",
    retryable: true,
    message: msg("generic.retry.error"),
    cause: error,
  };
};

export const toAppError = (error: unknown, options?: NormalizeOptions): AppError => {
  if (isAppError(error)) {
    return error;
  }
  if (error instanceof ApiError) {
    return mapApiError(error, options);
  }
  return mapUnknownError(error, options);
};

export const appErrorMessageKey = (error: AppError): MessageKey =>
  APP_CODE_TO_MESSAGE_KEY[error.code] ?? "generic.retry.error";

export const appErrorMessage = (error: unknown, options?: NormalizeOptions): string => {
  const normalized = toAppError(error, options);
  const apiMessage = normalized.message?.trim();
  if (apiMessage) return apiMessage;
  const key = appErrorMessageKey(normalized);
  return msg(key);
};
