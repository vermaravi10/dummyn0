import { ApiError } from "@/lib/api/client";
import { sessionBoundary } from "@/lib/auth/session-boundary";
import {
  NEST_API_ERROR_CODES,
  NEST_API_ERROR_MESSAGES,
} from "@/lib/api/constants/error-constants";

type MaybeWrapped<T> = T | { data?: T; message?: string };

export const unwrapData = <T>(value: MaybeWrapped<T>): T => {
  if (
    value &&
    typeof value === "object" &&
    "data" in value &&
    (value as { data?: unknown }).data !== undefined
  ) {
    return (value as { data: T }).data;
  }
  return value as T;
};

export const requireNonEmptyString = (value: string, message: string) => {
  if (!value || !value.trim()) {
    throw new ApiError(400, message);
  }
  return value.trim();
};

export const requireAuthorizationHeaders = (): Record<string, string> => {
  const accessToken = sessionBoundary.auth.getAccessToken();
  if (!accessToken) {
    throw new ApiError(401, NEST_API_ERROR_MESSAGES.noActiveSession, {
      code: NEST_API_ERROR_CODES.unauthorized,
    });
  }
  return { Authorization: `Bearer ${accessToken}` };
};

