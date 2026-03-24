"use client";

import { ChatMessage as ChatMessageType } from "@/components/Playground/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import { SuggestionEntry, usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import {
  Ellipsis,
  Eye,
  History,
  MessageSquare,
  SquareCode,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { ChatInput } from "./ChatInput";
import { ChatMessage } from "./ChatMessage";
import { EditTimeline } from "./EditTimeline";
import { ErrorCard } from "./ErrorCard";
import { MobileChatInput } from "./MobileChatInput";
import { MultiselectModal } from "./MultiselectModal";
import { ProgressPanel } from "./ProgressPanel";
import { SuggestionChips } from "./SuggestionChips";

interface ChatPanelProps {
  isMobile?: boolean;
  projectId?: string;
}

export function ChatPanel({ isMobile = false, projectId }: ChatPanelProps) {
  const {
    messages,
    progressMode,
    isThinking,
    thinkingDuration,
    setProjectId,
    progressInitTimestamp,
    editTimeline,
    editTimelineInitTimestamp,
    suggestions,
    errors,
    progressInstances,
    editTimelineInstances,
  } = usePlaygroundStore();

  // Set projectId in store when available
  useEffect(() => {
    if (projectId) {
      setProjectId(projectId);
    }
  }, [projectId, setProjectId]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<React.ElementRef<typeof ScrollArea>>(null);
  const bottomMarkerRef = useRef<HTMLDivElement>(null);

  // Create unified timeline sorted by timestamp
  type TimelineItem =
    | {
        type: "message";
        id: string;
        timestamp: number;
        message: ChatMessageType;
      }
    | {
        type: "progress";
        id: string;
        timestamp: number;
        baselineTimestamp?: number;
      }
    | {
        type: "editTimeline";
        id: string;
        timestamp: number;
        baselineTimestamp?: number;
      }
    | {
        type: "suggestion";
        id: string;
        timestamp: number;
        suggestion: SuggestionEntry;
      }
    | {
        type: "error";
        id: string;
        timestamp: number;
        message: string;
        details?: string;
      };

  const timelineItems: TimelineItem[] = [];

  // Add messages
  messages?.forEach((message) => {
    timelineItems.push({
      type: "message",
      id: message.id,
      timestamp: message.timestamp,
      message,
    });
  });

  // Add all progress instances (one per prompt) - both inline and modal
  // Use initTimestamp for ordering since ProgressStep doesn't have timestamps
  progressInstances?.forEach((instance) => {
    // Only show inline progress in chat panel (modal is shown above input)
    if (instance.mode === "inline" && instance.steps?.length > 0) {
      timelineItems.push({
        type: "progress",
        id: instance.id,
        timestamp: instance.initTimestamp, // Use initTimestamp for ordering
        baselineTimestamp: instance.baselineTimestamp,
      });
    }
  });

  // Add all edit timeline instances (one per prompt)
  // Use the timestamp of the first entry for ordering, not initTimestamp
  editTimelineInstances?.forEach((instance) => {
    if (instance.entries?.length > 0) {
      // Use first entry's timestamp for ordering to maintain arrival order
      const firstEntryTimestamp =
        instance.entries[0]?.timestamp || instance.initTimestamp;
      timelineItems.push({
        type: "editTimeline",
        id: instance.id,
        timestamp: firstEntryTimestamp, // Use actual entry timestamp for ordering
        baselineTimestamp: instance.baselineTimestamp,
      });
    }
  });

  // Legacy support - also add current progress/edit timeline if they exist
  if (progressMode === "inline" && progressInitTimestamp) {
    // Check if already added from instances
    const alreadyAdded = timelineItems.some(
      (item) =>
        item.type === "progress" && item.timestamp === progressInitTimestamp
    );
    if (!alreadyAdded) {
      timelineItems.push({
        type: "progress",
        id: "progress_inline_legacy",
        timestamp: progressInitTimestamp,
      });
    }
  }

  if (editTimeline?.length > 0 && editTimelineInitTimestamp) {
    // Check if already added from instances
    const alreadyAdded = timelineItems.some(
      (item) =>
        item.type === "editTimeline" &&
        item.timestamp === editTimelineInitTimestamp
    );
    if (!alreadyAdded) {
      timelineItems.push({
        type: "editTimeline",
        id: "edit_timeline_legacy",
        timestamp: editTimelineInitTimestamp,
      });
    }
  }

  // Add suggestions
  suggestions?.forEach((suggestion) => {
    timelineItems?.push({
      type: "suggestion",
      id: suggestion?.id,
      timestamp: suggestion?.timestamp,
      suggestion,
    });
  });

  // Add errors
  errors?.forEach((error) => {
    timelineItems?.push({
      type: "error",
      id: error?.id,
      timestamp: error?.timestamp,
      message: error?.message,
      details: error?.details,
    });
  });

  // Sort by timestamp
  timelineItems?.sort((a, b) => a.timestamp - b.timestamp);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    // Use setTimeout to ensure DOM is updated
    const timeoutId = setTimeout(() => {
      if (bottomMarkerRef.current) {
        bottomMarkerRef.current.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    }, 50); // Small delay to ensure content is rendered

    return () => clearTimeout(timeoutId);
  }, [messages, progressMode, editTimeline, suggestions, errors, isThinking]);

  return (
    <div
      className={cn(
        "flex flex-col h-full",
        isMobile ? "bg-white" : "rounded-2xl border border-[var(--n0-border-primary)]"
      )}
      style={
        !isMobile
          ? {
              backgroundColor: "#F7F9FF",
            }
          : undefined
      }
    >
      {/* Messages Area */}
      <ScrollArea ref={scrollAreaRef} className="flex-1">
        <div
          ref={scrollRef}
          className={cn("flex flex-col  p-2", isMobile ? "pb-0" : "")}
        >
          {(messages?.length ?? 0) === 0 &&
          progressMode !== "inline" &&
          (editTimeline?.length ?? 0) === 0 &&
          (suggestions?.length ?? 0) === 0 &&
          (errors?.length ?? 0) === 0 ? (
            <div className="flex-1 flex items-center justify-center text-[var(--n0-text-muted)] text-sm py-8">
              Start a conversation to begin building...
            </div>
          ) : (
            <>
              {(timelineItems ?? [])
                ?.slice()
                ?.sort((a, b) => {
                  const ta = Number.isFinite(a?.timestamp)
                    ? a.timestamp
                    : Infinity;
                  const tb = Number.isFinite(b?.timestamp)
                    ? b.timestamp
                    : Infinity;

                  // If timestamps are equal (or very close), prioritize order:
                  // 1. progress (inline) should come before editTimeline
                  // 2. messages come first
                  // 3. editTimeline comes after progress
                  if (Math.abs(ta - tb) < 1000) {
                    // Timestamps are within 1 second, use type priority
                    const typePriority: Record<string, number> = {
                      message: 0,
                      progress: 1,
                      editTimeline: 2,
                      suggestion: 3,
                      error: 4,
                    };
                    const priorityA = typePriority[a?.type || ""] ?? 999;
                    const priorityB = typePriority[b?.type || ""] ?? 999;
                    if (priorityA !== priorityB) {
                      return priorityA - priorityB;
                    }
                  }

                  return ta - tb;
                })
                .map((item) => {
                  switch (item?.type) {
                    case "message":
                      return (
                        <ChatMessage key={item?.id} message={item?.message} />
                      );
                    case "progress": {
                      // Find the instance for this progress item
                      const instance = progressInstances?.find(
                        (inst) => inst.id === item?.id
                      );
                      if (!instance || instance.steps.length === 0) return null;
                      // Deep copy steps to ensure isolation
                      const isolatedSteps = instance.steps.map((s) => ({
                        ...s,
                      }));
                      return (
                        <ProgressPanel
                          key={item?.id}
                          mode="inline"
                          instanceId={instance.id}
                          instanceSteps={isolatedSteps}
                          instanceMode={instance.mode}
                        />
                      );
                    }
                    case "editTimeline": {
                      // Find the instance for this edit timeline item
                      const instance = editTimelineInstances?.find(
                        (inst) => inst.id === item?.id
                      );
                      if (!instance || instance.entries.length === 0)
                        return null;
                      // Deep copy entries to ensure isolation
                      const isolatedEntries = instance.entries.map((e) => ({
                        ...e,
                      }));
                      return (
                        <EditTimeline
                          key={item?.id}
                          instanceId={instance.id}
                          instanceEntries={isolatedEntries}
                        />
                      );
                    }
                    case "suggestion":
                      return (
                        <SuggestionChips
                          key={item?.id}
                          suggestionId={item?.suggestion?.id}
                        />
                      );
                    case "error":
                      return (
                        <ErrorCard
                          key={item?.id}
                          message={item?.message}
                          details={item?.details}
                          isMobile={isMobile}
                        />
                      );
                    default:
                      return null;
                  }
                })}

              {/* Thinking Indicator - show when thinking or after thinking ends */}
              {isThinking && (
                <div className="flex items-center gap-2 text-[var(--n0-text-secondary)] text-sm">
                  {!thinkingDuration && (
                    <div className="w-4 h-4 border-2 border-[#435260] border-t-transparent rounded-full animate-spin" />
                  )}
                  <span>
                    {thinkingDuration
                      ? `Thought for ${Math.floor(thinkingDuration / 1000)}s`
                      : "Thinking..."}
                  </span>
                </div>
              )}

              {/* Bottom marker for auto-scroll */}
              <div ref={bottomMarkerRef} className="h-0" />
            </>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div className={cn("flex-shrink-0", isMobile ? "p-0" : "p-4 pt-0")}>
        {/* Progress Panel (modal mode - above input) */}
        {progressMode === "modal" && (
          <div className="-mb-px">
            <ProgressPanel mode="modal" />
          </div>
        )}
        <div className={cn(progressMode === "modal" && "-mt-px")}>
          {isMobile ? (
            <MobileChatInput projectId={projectId} />
          ) : (
            <ChatInput projectId={projectId} />
          )}
        </div>
      </div>

      {/* Modals */}
      <MultiselectModal />
    </div>
  );
}

export function MobileProjectFooter() {
  const { mobileView, setMobileView, deviceView, setDeviceView, previewUrl } =
    usePlaygroundStore();
  const { filesystem } = useCodeStore();
  const { status } = usePreviewStore();

  // Check if filesystem is empty

  const isFilesystemEmpty =
    !filesystem || !filesystem.children || filesystem.children.size === 0;

  return (
    <div
      className="flex-shrink-0 border-t border-[var(--n0-border-primary)] px-4 py-3"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      <div className="flex items-center justify-between">
        {/* Left - History Icon */}
        <button
          type="button"
          className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)] transition-colors"
          aria-label="History"
        >
          <History className="w-5 h-5" />
        </button>

        {/* Center - View Switch (Chat, Preview, Code) */}
        <div className="flex items-center gap-1 bg-[var(--n0-bg-hover)] rounded-2xl p-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => setMobileView("chat")}
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200",
              mobileView === "chat"
                ? "bg-white shadow-sm text-[var(--n0-text-strong)]"
                : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
            )}
            aria-label="Chat"
          >
            <MessageSquare
              className={cn(
                "w-5 h-5",
                mobileView === "chat" ? "text-[var(--n0-text-strong)]" : "text-[var(--n0-text-secondary)]"
              )}
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileView("preview")}
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200",
              mobileView === "preview"
                ? "bg-white shadow-sm text-[var(--n0-text-strong)]"
                : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
            )}
            aria-label="Preview"
          >
            <Eye
              className={cn(
                "w-5 h-5",
                mobileView === "preview" ? "text-[var(--n0-text-strong)]" : "text-[var(--n0-text-secondary)]"
              )}
            />
          </button>
          <button
            type="button"
            onClick={() => !isFilesystemEmpty && setMobileView("code")}
            disabled={isFilesystemEmpty}
            title={
              isFilesystemEmpty ? "Restricted: No code files available" : "Code"
            }
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200 relative",
              mobileView === "code"
                ? "bg-white shadow-sm text-[var(--n0-text-strong)]"
                : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
              isFilesystemEmpty &&
                "opacity-50 cursor-not-allowed hover:text-[var(--n0-text-secondary)]"
            )}
            aria-label={isFilesystemEmpty ? "Code (Restricted)" : "Code"}
          >
            <SquareCode
              className={cn(
                "w-5 h-5",
                mobileView === "code" ? "text-[var(--n0-text-strong)]" : "text-[var(--n0-text-secondary)]",
                isFilesystemEmpty && "opacity-50"
              )}
            />
          </button>
        </div>

        {/* Right - More Options Icon */}
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] hover:text-[var(--n0-text-primary)] transition-colors"
          aria-label="More options"
          type="button"
        >
          <Ellipsis className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}

