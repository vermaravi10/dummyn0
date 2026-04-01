"use client";

import { useState, useRef, KeyboardEvent, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { useSSE } from "@/hooks/useSSE";
import { setSelectedNodeId } from "@/ast/visual-edit";
import { Plus, MessageSquare, Mic, Square, PencilRuler } from "lucide-react";
import { cn } from "@/lib/utils";
interface ChatInputProps {
  isMobile?: boolean;
  projectId?: string;
}

export function ChatInput({ isMobile = false, projectId }: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const {
    inputValue,
    setInputValue,
    isGenerating,
    isStreaming,
    progressMode,
    isVisualEditEnabled,
    setVisualEditEnabled,
  } = usePlaygroundStore();
  const previewStatus = usePreviewStore((state) => state.status);
  const isPreviewReady = previewStatus === "ready";
  const hasModalProgress = progressMode === "modal";

  // Use projectId from props or generate one
  // Line 27 - Move to useMemo or useState
  const effectiveProjectId = useMemo(
    () => projectId || `prj_${Date.now()}`,
    [projectId]
  );
  const { startStream, stopStreaming } = useSSE(effectiveProjectId);

  const handleSubmit = async () => {
    if (!inputValue.trim() || isGenerating) return;

    const prompt = inputValue.trim();
    setInputValue("");

    // Add user message
    usePlaygroundStore.getState().addMessage({
      id: `msg_user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: "user",
      content: prompt,
      events: [
        {
          type: "text",
          content: prompt,
          timestamp: Date.now(),
        },
      ],
      timestamp: Date.now(),
    });

    // Start SSE stream with real API
    await startStream(prompt);
  };

  const handleStop = () => {
    stopStreaming();
  };

  const handleVisualEditToggle = () => {
    if (!isPreviewReady) {
      setVisualEditEnabled(false);
      setSelectedNodeId(null);
      return;
    }

    const nextEnabled = !isVisualEditEnabled;
    setVisualEditEnabled(nextEnabled);
    if (!nextEnabled) {
      setSelectedNodeId(null);
    }
  };

  useEffect(() => {
    if (isPreviewReady || !isVisualEditEnabled) return;
    setVisualEditEnabled(false);
    setSelectedNodeId(null);
  }, [isPreviewReady, isVisualEditEnabled, setVisualEditEnabled]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Auto-resize textarea
  const handleInput = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`;
    }
  };

  return (
    <div
      className={cn(
        "bg-white border transition-colors",
        hasModalProgress
          ? "rounded-b-2xl rounded-t-none border-t-0"
          : "rounded-2xl",

        isMobile ? "mx-4 mb-2" : ""
      )}
    >
      {/* Input Area */}
      <div className="p-3">
        <textarea
          ref={textareaRef}
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            handleInput();
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder={
            isMobile
              ? "Ask N0, What changes you need ?"
              : "What do you want me to build ?"
          }
          className="w-full resize-none outline-none text-sm text-[#192028] placeholder:text-[#9CA3AF] min-h-[24px] max-h-[120px]"
          rows={1}
        />
      </div>

      {/* Action Bar */}
      <div className="flex items-center justify-between px-3 pb-3">
        <div className="flex items-center gap-2">
          {/* Add Attachment */}
          <button className="w-8 h-8 flex items-center justify-center rounded-full border border-[#E3ECF5] text-[#6A6E72] hover:bg-[#F4F6F9] transition-colors">
            <Plus className="w-4 h-4" />
          </button>

          {/* Discuss Mode */}
          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E3ECF5] text-[#6A6E72] hover:bg-[#F4F6F9] transition-colors text-sm">
            <MessageSquare className="w-4 h-4" />
            <span>Discuss</span>
          </button>

          <button
            type="button"
            onClick={handleVisualEditToggle}
            disabled={!isPreviewReady}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full border transition-colors text-sm",
              isVisualEditEnabled
                ? "border-[#435260] bg-[#F0F5FA] text-[#192028]"
                : "border-[#E3ECF5] text-[#6A6E72] hover:bg-[#F4F6F9]",
              !isPreviewReady && "opacity-50 cursor-not-allowed hover:bg-transparent"
            )}
            aria-pressed={isVisualEditEnabled}
            title={
              !isPreviewReady
                ? "Load preview to enable visual edits"
                : isVisualEditEnabled
                ? "Disable visual edits"
                : "Enable visual edits"
            }
          >
            <PencilRuler className="w-4 h-4" />
            <span>Edit</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Voice Input */}
          <button className="w-8 h-8 flex items-center justify-center rounded-full text-[#6A6E72] hover:bg-[#F4F6F9] transition-colors">
            <Mic className="w-4 h-4" />
          </button>

          {/* Submit/Stop Button */}
          {isStreaming || isGenerating ? (
            <Button
              variant="icon-primary"
              size="icon"
              onClick={handleStop}
              className="w-8 h-8"
            >
              <Square className="w-3 h-3 fill-current" />
            </Button>
          ) : (
            <Button
              variant="icon-primary"
              size="icon"
              onClick={handleSubmit}
              disabled={!inputValue.trim()}
              className="w-8 h-8"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12.5 1.5L6.5 7.5M12.5 1.5L8.5 12.5L6.5 7.5M12.5 1.5L1.5 5.5L6.5 7.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
