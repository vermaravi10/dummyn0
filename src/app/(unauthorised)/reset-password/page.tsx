"use client";

import ResetPasswordContent from "@/components/Auth/ResetPasswordContent";
import { Suspense } from "react";

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#E8ECF0]">
          <div className="animate-pulse text-[#192028]">Loading...</div>
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
