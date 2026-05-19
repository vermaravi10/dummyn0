"use client";

import { cn } from "@/lib/utils";
import {
  selectCurrentModalProgressInstance,
  usePlaygroundStore,
} from "@/stores/playground-store";
import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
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

  const [isCollapsed, setIsCollapsed] = useState(mode === "modal");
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
            <div
              aria-hidden
              className="h-5 w-5 shrink-0 animate-spin rounded-full"
              style={{
                background:
                  "conic-gradient(from 0deg at 50% 50%, #FFFFFF 0deg, #FFFFFF 26deg, hsl(var(--color-states-active-n0-color-active)) 95deg, hsl(var(--color-states-active-n0-color-active-border)) 235deg, rgba(255, 255, 255, 0.45) 285deg, #FFFFFF 360deg)",
                WebkitMaskImage:
                  "radial-gradient(farthest-side, transparent calc(100% - 2.2px), black calc(100% - 1.35px))",
                maskImage:
                  "radial-gradient(farthest-side, transparent calc(100% - 2.2px), black calc(100% - 1.35px))",
              }}
            />
          ) : isFailed ? (
            <div className="w-5 h-5 rounded-full border-2 border-red-600 flex items-center justify-center">
              <span className="text-red-600 text-xs font-bold">Ã—</span>
            </div>
          ) : (
            <div className="w-5 h-5 rounded-full border border-dashed border-[#C5C8CD]" />
          )}
        </div>
        {/* Step Label */}
        <div className="relative flex-1 overflow-hidden">
          <span
            className={cn(
              "block text-[14px] leading-[145%] font-weight-400 tracking-[0px] font-normal [font-family:var(--text-sm-font-family,Geist)]",
              isInProgress ? "pr-16" : "pr-12",
              isDone && "text-[#192028]",
              isInProgress &&
                "bg-[linear-gradient(90deg,#000_0%,#000_26%,#141414_36%,#2e2e2e_46%,#5a5a5a_56%,rgba(160,162,168,0.98)_66%,rgba(228,229,232,1)_78%,#F5F7FB_90%,#F5F7FB_100%)] bg-clip-text text-transparent [-webkit-background-clip:text] [-webkit-text-fill-color:transparent]",
              isPending && "text-[#95989C]",
              isFailed && "text-red-600",
            )}
          >
            {step.label}
          </span>
          {isInProgress && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 w-[min(58%,11.5rem)] min-w-[7.75rem] bg-[linear-gradient(to_left,#F5F7FB_0%,#F5F7FB_14%,rgba(245,247,251,0.98)_32%,rgba(245,247,251,0.72)_58%,rgba(245,247,251,0.28)_82%,transparent_100%)]"
            />
          )}
        </div>
      </div>
    );
  };

  // Modal mode: Collapsible panel above chat input
  if (mode === "modal") {
    const visibleSteps = steps.slice(0, 5);
    const completedDisplay = String(completedCount);
    const totalDisplay = String(totalCount);

    return (
      <div
        ref={containerRef}
        tabIndex={-1}
        className="rounded-t-3xl border border-[var(--n0-border-primary)] border-b-0 text-white overflow-hidden focus:outline-none"
      >
        {/* Header - Button fills the entire header div */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="w-full h-full flex items-center justify-between px-4 py-3 bg-[#192028] transition-colors"
        >
          <div className="flex items-center gap-1 min-w-0 flex-1">
            <span className="w-4 h-4 rounded-full border-2 border-[#9DA7B3] border-t-transparent animate-spin shrink-0" />
            <span className="shrink-0 overflow-hidden text-ellipsis whitespace-nowrap text-[14px] leading-[125%] tracking-[0px] font-medium text-white/70 [font-family:var(--text-sm-font-family,Geist)]">
              Working...
            </span>
            {activeStep?.label ? (
              <span className="relative min-w-0 flex-1 overflow-hidden">
                <span className="overflow-hidden text-left text-ellipsis whitespace-nowrap text-[14px] leading-[125%] tracking-[0px] font-medium [font-family:var(--text-sm-font-family,Geist)] [display:-webkit-box] [-webkit-line-clamp:1] [-webkit-box-orient:vertical] bg-[linear-gradient(90deg,#FFFFFF_0%,#FFFFFF_18%,rgba(255,255,255,0.82)_38%,rgba(255,255,255,0.38)_68%,rgba(255,255,255,0.06)_92%,rgba(255,255,255,0)_100%)] bg-clip-text text-transparent [-webkit-background-clip:text] [-webkit-text-fill-color:transparent]">
                  {activeStep?.label}
                </span>
                <span className="pointer-events-none absolute inset-y-0 right-0 w-[min(42%,8rem)] min-w-[6rem] bg-gradient-to-l from-[#192028] from-[8%] via-[#192028]/92 via-[48%] to-transparent" />
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-right text-[10px] leading-[125%] tracking-[0px] font-normal text-[#FFFFFF] [font-family:var(--font-1-text-2xs-font-family,Geist)]">
              {`${completedDisplay}/${totalDisplay}`}
            </span>
            <ChevronsUpDown
              className="h-4 w-4 shrink-0 text-white"
              strokeWidth={2}
              aria-hidden
            />
          </div>
        </button>

        {/* Steps List */}
        {!isCollapsed && (
          <div className="bg-[#F5F7FB] p-3 border-b border-[var(--n0-border-primary)]">
            <div className="max-h-[168px] overflow-y-auto pr-1">
              {(steps.length > 5 ? steps : visibleSteps)?.map(renderStep)}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Inline mode: Normal chat response
  return (
    <div ref={containerRef} tabIndex={-1} className="mb-2   focus:outline-none">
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
            {activeStep ? `Progress: ${activeStep.label}` : "Progress"}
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
