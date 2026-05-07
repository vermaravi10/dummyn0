"use client";

import { cn } from "@/lib/utils";
import {
  selectCurrentModalProgressInstance,
  usePlaygroundStore,
} from "@/stores/playground-store";
import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { ProgressStep } from "./sse-types";
import { useCollapsibleFocus } from "./use-collapsible-focus";

interface ProgressPanelProps {
  mode: "modal" | "inline";
  instanceId?: string; // Optional: render specific instance instead of current
  instanceSteps?: ProgressStep[]; // Optional: steps for this instance
  instanceMode?: "modal" | "inline"; // Optional: mode for this instance
}

export function ProgressPanel({
  mode,
  instanceId,
  instanceSteps,
  instanceMode,
}: ProgressPanelProps) {
  const progressInstances = usePlaygroundStore(
    (state) => state.progressInstances,
  );
  const modalInstance = usePlaygroundStore(selectCurrentModalProgressInstance);

  // If instance data is provided, use it exclusively; otherwise use current store state
  const isUsingInstance =
    instanceSteps !== undefined && instanceMode !== undefined;
  // Deep copy steps to ensure isolation
  const steps = isUsingInstance
    ? (instanceSteps || []).map((s) => ({ ...s })) // Deep copy for isolation
    : mode === "inline"
      ? progressInstances
          .filter((inst) => inst.mode === "inline" && inst.steps.length > 0)
          .sort((a, b) => b.initTimestamp - a.initTimestamp)[0]?.steps || []
      : modalInstance?.steps || [];
  const effectiveMode = isUsingInstance
    ? instanceMode
    : mode === "inline"
      ? "inline"
      : (modalInstance?.mode ?? null);

  const [isCollapsed, setIsCollapsed] = useState(false);
  const containerRef = useCollapsibleFocus(!isCollapsed);

  // For instances, check the instance mode; for legacy, check store mode
  if (mode === "inline") {
    if (effectiveMode !== "inline" || !steps || steps.length === 0) return null;
  } else {
    if (effectiveMode !== "modal" || !steps || steps.length === 0) return null;
  }

  // Find the current active step (in_progress) or first pending step
  const activeStep = steps.find((s) => s.status === "in_progress");
  const completedCount = steps.filter((s) => s.status === "completed").length;
  const totalCount = steps.length;

  const renderStep = (step: (typeof steps)[0]) => {
    const isDone = step.status === "completed";
    const isInProgress = step.status === "in_progress";
    const isPending = step.status === "pending";
    const isFailed = step.status === "failed";

    return (
      <div key={step.id} className="flex items-center gap-3 py-2 text-sm">
        {/* Status Icon */}
        <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center relative">
          {isDone ? (
            <div className="w-5 h-5 rounded-full border border-green-600 flex items-center justify-center">
              <Check className="w-3 h-3 text-green-600 " />
            </div>
          ) : isInProgress ? (
            <div className="w-5 h-5 rounded-full border border-green-600 border-t-transparent animate-spin" />
          ) : isFailed ? (
            <div className="w-5 h-5 rounded-full border-2 border-red-600 flex items-center justify-center">
              <span className="text-red-600 text-xs font-bold">Ã—</span>
            </div>
          ) : (
            <div className="w-5 h-5 rounded-full border border-[var(--n0-border-primary)] " />
          )}
        </div>
        {/* Step Label */}
        <span
          className={cn(
            "flex-1",
            isDone && "text-[var(--n0-text-primary)] font-medium",
            isInProgress && "text-[var(--n0-text-primary)] font-medium",
            isPending && "text-[var(--n0-text-secondary)]",
            isFailed && "text-red-600",
          )}
        >
          {step.label}
        </span>
      </div>
    );
  };

  // Modal mode: Collapsible panel above chat input
  if (mode === "modal") {
    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        className="rounded-t-lg border border-[var(--n0-border-primary)] border-b-0 bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] text-white overflow-hidden focus:outline-none"
      >
        {/* Header - Button fills the entire header div */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-full h-full flex items-center justify-between p-3 bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] hover:bg-[linear-gradient(180deg,#536372_0%,#1F2D3A_100%)] transition-colors"
        >
          <div className="flex items-center gap-2">
            <ChevronDown
              className={cn(
                "w-4 h-4 text-white transition-transform duration-200",
                isCollapsed ? "rotate-[-90deg]" : "rotate-0",
              )}
            />
            <span className="text-sm font-medium text-white">
              {activeStep ? `Working: ${activeStep.label}` : "Progress"}
            </span>
          </div>
          <span className="text-xs text-white">
            {completedCount}/{totalCount}
          </span>
        </button>

        {/* Steps List */}
        {!isCollapsed && (
          <div className="bg-[#F8F8F8] p-3 space-y-1 border-b border-[var(--n0-border-primary)]">
            {steps?.map(renderStep)}
          </div>
        )}
      </div>
    );
  }

  // Inline mode: Normal chat response
  return (
    <div
      ref={containerRef}
      tabIndex={-1}
      className="mb-2  bg-white rounded-2xl border border-[var(--n0-border-primary)] focus:outline-none"
    >
      {/* Header */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={cn(
          "w-full flex items-center justify-between p-2  border-[var(--n0-border-primary)]",
          !isCollapsed && "border-b border-[var(--n0-border-primary)]",
        )}
      >
        <div className="flex items-center gap-2">
          <ChevronDown
            className={cn(
              "w-4 h-4 text-[var(--n0-text-secondary)] transition-transform duration-200",
              isCollapsed ? "rotate-[-90deg]" : "rotate-0",
            )}
          />
          <span className="text-sm font-medium text-[var(--n0-text-primary)]">
            {activeStep ? `Plan: ${activeStep.label}` : "Progress"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold !text-[#476FB5]">
            {!isCollapsed ? "Hide" : "Show"}
          </span>
        </div>
      </button>

      {/* Steps List */}
      {!isCollapsed && (
        <div className="p-3 space-y-1">{steps.map(renderStep)}</div>
      )}
    </div>
  );
}
