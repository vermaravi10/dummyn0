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
        "flex items-start gap-3 p-3 rounded-lg",
        "bg-[#FEE2E2] border border-[#FCA5A5]",
        isMobile ? "mx-4" : ""
      )}
    >
      <AlertCircle className="w-5 h-5 text-[#DC2626] flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[#DC2626] leading-relaxed">
          {message}
        </p>
        {details && (
          <p className="text-sm text-[#991B1B] mt-1 leading-relaxed">
            {details}
          </p>
        )}
      </div>
    </div>
  );
}

