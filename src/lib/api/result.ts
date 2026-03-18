import { toAppError, type AppError, type ErrorScope } from "@/lib/errors/app-error";

export type Result<T, E = AppError> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });

export const err = <T = never>(error: AppError): Result<T> => ({
  ok: false,
  error,
});

export const toResult = async <T>(
  fn: () => Promise<T>,
  options?: { scope?: ErrorScope }
): Promise<Result<T>> => {
  try {
    return ok(await fn());
  } catch (error) {
    return err(toAppError(error, { scope: options?.scope }));
  }
};

export const unwrapResult = <T>(result: Result<T>): T => {
  if (!result.ok) {
    throw result.error;
  }
  return result.data;
};
