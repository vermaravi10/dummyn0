/**
 * Attach a cache-busting query parameter so iframe reloads even when
 * backend returns the same deployed URL path for newer builds.
 */
export function withPreviewCacheBust(url: string): string {
  if (!url || typeof url !== "string") return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("_preview_ts", Date.now().toString());
    return parsed.toString();
  } catch {
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}_preview_ts=${Date.now()}`;
  }
}
