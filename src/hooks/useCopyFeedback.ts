"use client";

import { useCallback, useEffect, useState } from "react";

const COPY_FEEDBACK_MS = 5000;

/**
 * Hook for copy-to-clipboard with visual feedback.
 * Returns copiedKey: when set, the button that last copied (by key) should show a green checkmark.
 * After COPY_FEEDBACK_MS (5s), copiedKey is cleared and the copy icon is shown again.
 */
export function useCopyFeedback() {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (copiedKey === null) return;
    const t = setTimeout(() => setCopiedKey(null), COPY_FEEDBACK_MS);
    return () => clearTimeout(t);
  }, [copiedKey]);

  const copyToClipboard = useCallback(
    async (text: string, key?: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key ?? text);
      } catch {
        setCopiedKey(null);
      }
    },
    [],
  );

  /** Call after copying via another method (e.g. execCommand) to show checkmark for 5s */
  const showCopiedKey = useCallback((key: string) => {
    setCopiedKey(key);
  }, []);

  return { copiedKey, copyToClipboard, showCopiedKey };
}
