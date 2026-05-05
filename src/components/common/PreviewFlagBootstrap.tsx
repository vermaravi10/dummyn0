"use client";

import { useEffect } from "react";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";

export function PreviewFlagBootstrap() {
  useEffect(() => {
    isWebContainerFallbackEnabled();
  }, []);

  return null;
}
