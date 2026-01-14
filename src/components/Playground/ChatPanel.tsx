"use client";

import { useRef, useEffect } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useCodeStore } from "@/stores/code-store";
import { ChatMessage as ChatMessageType } from "@/components/Playground/types";
import { ChatMessage } from "./ChatMessage";
import { ChatInput } from "./ChatInput";
import { MobileChatInput } from "./MobileChatInput";
import { ProgressPanel } from "./ProgressPanel";
import { EditTimeline } from "./EditTimeline";
import { SuggestionChips } from "./SuggestionChips";
import { MultiselectModal } from "./MultiselectModal";
import { cn } from "@/lib/utils";
import {
  Ellipsis,
  Eye,
  History,
  MessageSquare,
  SquareCode,
} from "lucide-react";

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
  } = usePlaygroundStore();

  // Set projectId in store when available
  useEffect(() => {
    if (projectId) {
      setProjectId(projectId);
    }
  }, [projectId, setProjectId]);
  const scrollRef = useRef<HTMLDivElement>(null);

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
    | { type: "suggestion"; id: string; timestamp: number; suggestion: any };

  const timelineItems: TimelineItem[] = [];

  // Add messages
  messages.forEach((message) => {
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
  if (editTimeline.length > 0 && editTimelineInitTimestamp) {
    timelineItems.push({
      type: "editTimeline",
      id: "edit_timeline",
      timestamp: editTimelineInitTimestamp,
    });
  }

  // Add suggestions
  suggestions.forEach((suggestion) => {
    timelineItems.push({
      type: "suggestion",
      id: suggestion.id,
      timestamp: suggestion.timestamp,
      suggestion,
    });
  });

  // Sort by timestamp
  timelineItems.sort((a, b) => a.timestamp - b.timestamp);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, progressMode, editTimeline, suggestions]);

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
      <ScrollArea className="flex-1">
        <div
          ref={scrollRef}
          className={cn("flex flex-col gap-4 p-4", isMobile ? "pb-0" : "")}
        >
          {messages.length === 0 &&
          progressMode !== "inline" &&
          editTimeline.length === 0 &&
          suggestions.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-[#9CA3AF] text-sm py-8">
              Start a conversation to begin building...
            </div>
          ) : (
            <>
              {timelineItems.map((item) => {
                switch (item.type) {
                  case "message":
                    return <ChatMessage key={item.id} message={item.message} />;
                  case "progress":
                    return <ProgressPanel key={item.id} mode="inline" />;
                  case "editTimeline":
                    return <EditTimeline key={item.id} />;
                  case "suggestion":
                    return (
                      <SuggestionChips
                        key={item.id}
                        suggestionId={item.suggestion.id}
                      />
                    );
                  default:
                    return null;
                }
              })}

              {/* Thinking Indicator - always show at end if thinking */}
              {isThinking && (
                <div className="flex items-center gap-2 text-[#6A6E72] text-sm">
                  <div className="w-4 h-4 border-2 border-[#435260] border-t-transparent rounded-full animate-spin" />
                  <span>
                    {thinkingDuration
                      ? `Thought for ${Math.floor(thinkingDuration / 1000)}s`
                      : "Thinking..."}
                  </span>
                </div>
              )}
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
  const { mobileView, setMobileView } = usePlaygroundStore();
  const { filesystem } = useCodeStore();

  // Check if filesystem is empty
  const isFilesystemEmpty =
    !filesystem || (filesystem?.children && filesystem.children.size === 0);

  return (
    <div
      className="flex-shrink-0 border-t border-[#E3ECF5] px-4 py-3"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      <div className="flex items-center justify-between">
        {/* Left - History Icon */}
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors"
          aria-label="History"
        >
          <History className="w-5 h-5" />
        </button>

        {/* Center - View Switch (Chat, Preview, Code) */}
        <div className="flex items-center gap-1 bg-[#F4F6F9] rounded-2xl p-1 flex-shrink-0">
          <button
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
        >
          <Ellipsis className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
