"use client";

import { CircleAlert, LoaderCircle, RefreshCw } from "lucide-react";

import { useEffect, useState } from "react";

interface BuildingPreviewModalProps {
  status: "idle" | "booting" | "installing" | "starting" | "ready" | "error";
  isStreaming?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function BuildingPreviewModal({
  status,
  isStreaming = false,
  error = null,
  onRetry,
}: BuildingPreviewModalProps) {
  const [currentMessage, setCurrentMessage] = useState<string>("");

  // Determine message based on status and streaming state
  useEffect(() => {
    if (error) {
      setCurrentMessage("Something went wrong");
    } else if (isStreaming) {
      setCurrentMessage("Getting your platform ready...");
    } else if (status === "booting") {
      setCurrentMessage("Getting your platform ready...");
    } else if (status === "installing") {
      setCurrentMessage("Preparing dependencies...");
    } else if (status === "starting") {
      setCurrentMessage("Setting up the environment...");
    } else if (status === "ready") {
      setCurrentMessage("Almost done...");
    } else {
      // When status is "idle" and not streaming, don't show any message
      setCurrentMessage("");
    }
  }, [status, isStreaming, error]);

  return (
    <div className="flex flex-col items-center justify-center gap-8 p-8 min-h-full">
      <div className="text-center space-y-2">
        <h3 className="text-xl font-semibold text-[var(--n0-text-primary)]">
          Building Your Idea
        </h3>
        <p className="text-sm text-[var(--n0-text-secondary)]">
          We&apos;re setting everything up for you
        </p>
      </div>

      {/* Animated preview window */}
      <div className="w-[320px] bg-white rounded-xl border border-[var(--n0-border-primary)] shadow-2xl overflow-hidden transform transition-all duration-500 hover:scale-105">
        {/* Window header */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--n0-bg-soft-2)] border-b border-[var(--n0-border-primary)]">
          <div className="w-3 h-3 rounded-full bg-[#FF5F56] shadow-sm" />
          <div className="w-3 h-3 rounded-full bg-[#FFBD2E] shadow-sm" />
          <div className="w-3 h-3 rounded-full bg-[#27CA40] shadow-sm" />
        </div>

        {/* Window content - Animated skeleton UI */}
        <div className="p-5 space-y-4 bg-gradient-to-b from-white to-[#F8FAFC]">
          {/* Header skeleton with animation */}
          <div className="space-y-2">
            <div className="h-12 bg-gradient-to-r from-[#F4F6F9] via-[#E3ECF5] to-[#F4F6F9] rounded-lg animate-shimmer bg-[length:200%_100%]" />
            <div className="h-3 w-2/3 bg-gradient-to-r from-[#F4F6F9] via-[#E3ECF5] to-[#F4F6F9] rounded-full animate-shimmer bg-[length:200%_100%]" />
          </div>

          {/* Two column grid with staggered animation */}
          <div className="grid grid-cols-2 gap-3">
            <div className="h-10 bg-gradient-to-r from-[#F4F6F9] via-[#E3ECF5] to-[#F4F6F9] rounded-lg animate-shimmer bg-[length:200%_100%] [animation-delay:0.1s]" />
            <div className="h-10 bg-gradient-to-r from-[#F4F6F9] via-[#E3ECF5] to-[#F4F6F9] rounded-lg animate-shimmer bg-[length:200%_100%] [animation-delay:0.2s]" />
          </div>

          {/* Progress bars with animation */}
          <div className="space-y-2">
            <div className="h-4 bg-gradient-to-r from-[#D4E4FF] via-[#E8F0FF] to-[#D4E4FF] rounded-full animate-shimmer bg-[length:200%_100%] [animation-delay:0.3s]" />
            <div className="h-4 w-3/4 bg-gradient-to-r from-[#D4E4FF] via-[#E8F0FF] to-[#D4E4FF] rounded-full animate-shimmer bg-[length:200%_100%] [animation-delay:0.4s]" />
            <div className="h-4 w-1/2 bg-gradient-to-r from-[#D4E4FF] via-[#E8F0FF] to-[#D4E4FF] rounded-full animate-shimmer bg-[length:200%_100%] [animation-delay:0.5s]" />
          </div>

          {/* Card elements */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            <div className="h-16 bg-gradient-to-br from-[#F4F6F9] to-[#E3ECF5] rounded-lg animate-pulse [animation-delay:0.6s]" />
            <div className="h-16 bg-gradient-to-br from-[#F4F6F9] to-[#E3ECF5] rounded-lg animate-pulse [animation-delay:0.7s]" />
            <div className="h-16 bg-gradient-to-br from-[#F4F6F9] to-[#E3ECF5] rounded-lg animate-pulse [animation-delay:0.8s]" />
          </div>

          {/* Status step inside the modal - only show when there's an active status or error */}
          {(error || currentMessage) && (
            <div className="pt-4 border-t border-[var(--n0-border-primary)]">
              {error ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-3 px-3 py-2.5 rounded-lg bg-red-50 border border-red-200 transition-all duration-500">
                    <CircleAlert className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-red-800 mb-1">
                        {currentMessage}
                      </p>
                      <p className="text-xs text-red-600 whitespace-pre-wrap">
                        {typeof error === "string" ? error : String(error)}
                      </p>
                    </div>
                  </div>

                  {onRetry && (
                    <button
                      type="button"
                      onClick={onRetry}
                      className="w-full px-4 py-2.5 text-sm bg-[#435260] text-white rounded-lg hover:bg-[#2B3947] transition-colors flex items-center justify-center gap-2"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Retry
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-[#D4E4FF] border border-[#435260] transition-all duration-500">
                  <LoaderCircle className="w-5 h-5 text-[var(--n0-text-strong)] flex-shrink-0 animate-spin" />
                  <span className="text-sm font-medium text-[var(--n0-text-primary)]">
                    {currentMessage}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

