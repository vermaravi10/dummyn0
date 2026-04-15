export type ApiResult<T> = { data: T };

export type ApiErrorShape = {
  message: string;
  code?: string;
  details?: unknown;
};
