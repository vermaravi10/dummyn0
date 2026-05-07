"use client";

import { useEffect, useRef } from "react";

/**
 * Focus and reveal a collapsible card when it expands.
 * Keeps behavior consistent across chat-panel cards.
 */
export function useCollapsibleFocus(isExpanded: boolean) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevExpandedRef = useRef(isExpanded);

  useEffect(() => {
    const wasExpanded = prevExpandedRef.current;
    prevExpandedRef.current = isExpanded;
    if (!isExpanded || wasExpanded) return;

    const node = containerRef.current;
    if (!node) return;

    const rafId = requestAnimationFrame(() => {
      node.focus({ preventScroll: true });
      node.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
    });

    return () => cancelAnimationFrame(rafId);
  }, [isExpanded]);

  return containerRef;
}
