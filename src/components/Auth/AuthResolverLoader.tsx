"use client";

import { Loader2 } from "lucide-react";

type AuthResolverLoaderProps = {
  title?: string;
  subtitle?: string;
};

export function AuthResolverLoader({
  title = "Setting things up",
  subtitle = "Preparing your workspace...",
}: AuthResolverLoaderProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1115]/30 backdrop-blur-md">
      <div className="relative w-[min(90vw,420px)] overflow-hidden rounded-3xl border border-white/60 bg-white/90 px-8 py-8 shadow-[0_24px_60px_rgba(15,17,21,0.25)]">
        <div className="absolute -top-24 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(17,24,39,0.18),transparent_70%)]" />
        <div className="absolute -right-16 top-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.2),transparent_70%)]" />
        <div className="absolute -left-16 bottom-6 h-32 w-32 rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.18),transparent_70%)]" />

        <div className="relative flex flex-col items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111827] text-white shadow-[0_12px_28px_rgba(17,24,39,0.3)]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <p className="text-base font-medium text-[#111827]">{title}</p>
            <p className="text-sm text-[#6b7280]">{subtitle}</p>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e5e7eb]">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[#111827]" />
          </div>
        </div>
      </div>
    </div>
  );
}
