"use client";

import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ErrorCardProps {
  message: string;
  details?: string;
  isMobile?: boolean;
}

export function ErrorCard({ message, details, isMobile = false }: ErrorCardProps) {
  return (
    <div
      className={cn(
        "w-full max-w-full min-w-0 overflow-hidden flex items-start gap-3 p-3 rounded-xl",
        "bg-[#FEE2E2] border border-[#FCA5A5]",
        isMobile ? "" : "",
      )}
    >
      <AlertCircle className="w-5 h-5 text-[#DC2626] flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[#B91C1C] leading-relaxed whitespace-pre-wrap break-all [overflow-wrap:anywhere]">
          {message}
        </p>
        {details && (
          <p className="text-xs text-[#991B1B] mt-2 leading-relaxed whitespace-pre-wrap break-all [overflow-wrap:anywhere] max-h-24 overflow-y-auto rounded-md bg-[#FECACA] px-2 py-1">
            {details}
          </p>
        )}
      </div>
    </div>
  );
}

