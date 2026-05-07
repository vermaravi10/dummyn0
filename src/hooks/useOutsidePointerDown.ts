"use client";

import { RefObject, useEffect } from "react";

interface UseOutsidePointerDownOptions<T extends HTMLElement> {
  enabled: boolean;
  ignoreSelector?: string;
  ref: RefObject<T | null>;
  onOutsidePointerDown: (event: PointerEvent) => void;
}

export function useOutsidePointerDown<T extends HTMLElement>({
  enabled,
  ignoreSelector,
  ref,
  onOutsidePointerDown,
}: UseOutsidePointerDownOptions<T>) {
  useEffect(() => {
    if (!enabled) return;

    const handlePointerDownCapture = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;

      if (
        ignoreSelector &&
        target instanceof Element &&
        target.closest(ignoreSelector)
      ) {
        return;
      }

      const container = ref.current;
      if (!container || container.contains(target)) return;

      onOutsidePointerDown(event);
    };

    document.addEventListener("pointerdown", handlePointerDownCapture, true);
    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDownCapture,
        true,
      );
    };
  }, [enabled, ignoreSelector, onOutsidePointerDown, ref]);
}
