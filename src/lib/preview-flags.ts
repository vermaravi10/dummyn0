const ENABLED_VALUE = "true";
let hasLoggedFlagState = false;

export function isWebContainerFallbackEnabled(): boolean {
  const rawValue = process.env.NEXT_PUBLIC_ENABLE_WEBCONTAINER_FALLBACK;
  const enabled =
    typeof rawValue === "string" &&
    rawValue.trim().toLowerCase() === ENABLED_VALUE;

  if (!hasLoggedFlagState && typeof window !== "undefined") {
    hasLoggedFlagState = true;
    console.log(
      `[PreviewFlags] NEXT_PUBLIC_ENABLE_WEBCONTAINER_FALLBACK=${String(
        rawValue,
      )} -> enabled=${enabled}`,
    );
  }

  return enabled;
}
