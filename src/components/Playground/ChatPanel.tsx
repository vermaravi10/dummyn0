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
    | { type: "progress"; id: string; timestamp: number }
    | { type: "editTimeline"; id: string; timestamp: number }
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

  // Add progress (inline mode only, modal is above input)
  if (progressMode === "inline" && progressInitTimestamp) {
    timelineItems.push({
      type: "progress",
      id: "progress_inline",
      timestamp: progressInitTimestamp,
    });
  }

  // Add edit timeline
  if (editTimeline?.length > 0 && editTimelineInitTimestamp) {
    timelineItems.push({
      type: "editTimeline",
      id: "edit_timeline",
      timestamp: editTimelineInitTimestamp,
    });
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
        isMobile ? "bg-white" : "rounded-2xl border border-[#E3ECF5]"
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
            <div className="flex-1 flex items-center justify-center text-[#9CA3AF] text-sm py-8">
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
                  return ta - tb;
                })
                .map((item) => {
                  switch (item?.type) {
                    case "message":
                      return (
                        <ChatMessage key={item?.id} message={item?.message} />
                      );
                    case "progress":
                      return <ProgressPanel key={item?.id} mode="inline" />;
                    case "editTimeline":
                      return <EditTimeline key={item?.id} />;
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
                <div className="flex items-center gap-2 text-[#6A6E72] text-sm">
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
      className="flex-shrink-0 border-t border-[#E3ECF5] px-4 py-3"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      <div className="flex items-center justify-between">
        {/* Left - History Icon */}
        <button
          type="button"
          className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors"
          aria-label="History"
        >
          <History className="w-5 h-5" />
        </button>

        {/* Center - View Switch (Chat, Preview, Code) */}
        <div className="flex items-center gap-1 bg-[#F4F6F9] rounded-2xl p-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => setMobileView("chat")}
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200",
              mobileView === "chat"
                ? "bg-white shadow-sm text-[#435260]"
                : "text-[#6A6E72] hover:text-[#192028]"
            )}
            aria-label="Chat"
          >
            <MessageSquare
              className={cn(
                "w-5 h-5",
                mobileView === "chat" ? "text-[#435260]" : "text-[#6A6E72]"
              )}
            />
          </button>
          <button
            type="button"
            onClick={() => setMobileView("preview")}
            className={cn(
              "w-10 h-10 flex items-center justify-center rounded-2xl transition-all duration-200",
              mobileView === "preview"
                ? "bg-white shadow-sm text-[#435260]"
                : "text-[#6A6E72] hover:text-[#192028]"
            )}
            aria-label="Preview"
          >
            <Eye
              className={cn(
                "w-5 h-5",
                mobileView === "preview" ? "text-[#435260]" : "text-[#6A6E72]"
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
                ? "bg-white shadow-sm text-[#435260]"
                : "text-[#6A6E72] hover:text-[#192028]",
              isFilesystemEmpty &&
                "opacity-50 cursor-not-allowed hover:text-[#6A6E72]"
            )}
            aria-label={isFilesystemEmpty ? "Code (Restricted)" : "Code"}
          >
            <SquareCode
              className={cn(
                "w-5 h-5",
                mobileView === "code" ? "text-[#435260]" : "text-[#6A6E72]",
                isFilesystemEmpty && "opacity-50"
              )}
            />
          </button>
        </div>

        {/* Right - More Options Icon */}
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors"
          aria-label="More options"
          type="button"
        >
          <Ellipsis className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
