import { ApiError } from "@/lib/api/client";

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

