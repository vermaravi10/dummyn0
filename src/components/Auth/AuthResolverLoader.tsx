"use client";

import { Loader2 } from "lucide-react";

export function AuthResolverLoader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-white/90 px-6 py-5 shadow-lg">
        <Loader2 className="h-6 w-6 animate-spin text-[#192028]" />
        <p className="text-sm text-[#192028]">Setting things up...</p>
      </div>
    </div>
  );
}
