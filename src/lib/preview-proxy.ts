const PREVIEW_PROXY_BASE = "/api/preview/apps";

const isHttpUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export const normalizePreviewTargetUrl = (value: string): string | null => {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed || !isHttpUrl(trimmed)) return null;
  return trimmed;
};

export const buildPreviewProxyUrl = (
  projectId: string,
  targetUrl: string
): string | null => {
  const normalizedTarget = normalizePreviewTargetUrl(targetUrl);
  if (!normalizedTarget) return null;
  const encodedProjectId = encodeURIComponent(projectId);
  return `${PREVIEW_PROXY_BASE}/${encodedProjectId}/?target=${encodeURIComponent(
    normalizedTarget
  )}`;
};

export const isLikelyAbsoluteHttpUrl = (value: string): boolean =>
  /^https?:\/\//i.test(value);

/** True only for http(s) URLs suitable as a preview deployment target. */
export const isValidPreviewTargetUrl = (value: string | null | undefined): boolean =>
  Boolean(value && normalizePreviewTargetUrl(value));

