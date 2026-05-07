"use client";

import { useSSE } from "@/hooks/useSSE";
import { usePlaygroundStore } from "@/stores/playground-store";
import { Plus, Square } from "lucide-react";
import { KeyboardEvent, useRef, useState } from "react";
import { Button } from "../ui/button";
import { ModelFamilySelect } from "@/components/Playground/ModelFamilySelect";
interface MobileChatInputProps {
  projectId?: string;
}

export function MobileChatInput({ projectId }: MobileChatInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);
  const { inputValue, setInputValue, isGenerating, isStreaming } =
    usePlaygroundStore();
  const isBusy = isStreaming || isGenerating;

  // Use projectId from props or generate one
  const [generatedId] = useState(() => `prj_${Date.now()}`);
  const effectiveProjectId = projectId || generatedId;
  const { startStream, stopStreaming } = useSSE(effectiveProjectId);

  const handleSubmit = async () => {
    if (!inputValue.trim() || isBusy) return;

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

  const handleStop = async () => {
    await stopStreaming();
    usePlaygroundStore.getState().setIsStreaming(false);
    usePlaygroundStore.getState().setIsGenerating(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!isBusy) {
        handleSubmit();
      }
    }
  };

  return (
    <div className="relative px-4 pb-4">
      {/* Input Container */}
      <div
        className={`relative bg-white rounded-3xl p-1 shadow-sm transition-all flex items-center ${
          isFocused ? "ring-2 ring-[#435260] ring-opacity-20" : ""
        }`}
      >
        {/* Left Button - Plus Icon */}
        <Button
          variant={"icon-secondary"}
          className="flex-shrink-0 ml-2 w-10 h-10 rounded-full border-2 border-[var(--n0-border-primary)] bg-white flex items-center justify-center hover:border-[#D1D5DB] transition-colors"
          aria-label="Add attachment"
        >
          <Plus className="w-5 h-5 text-[var(--n0-text-primary)]" strokeWidth={2.5} />
        </Button>

        <ModelFamilySelect
          disabled={isBusy}
          size="compact"
          className="flex-shrink-0 max-w-[100px] truncate"
        />

        {/* Input Field */}
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          placeholder="Ask NO, What changes you need ?"
          className="flex-1 h-12 px-3 rounded-2xl outline-none text-sm text-[var(--n0-text-primary)] placeholder:text-[var(--n0-text-muted)] bg-transparent"
          disabled={isBusy}
        />

        {/* Right Button - Submit/Stop */}
        <Button
          variant={"icon-primary"}
          onClick={isBusy ? handleStop : handleSubmit}
          disabled={isBusy ? false : !inputValue.trim()}
          className="flex-shrink-0 mr-2 w-10 h-10 rounded-full bg-[#192028] flex items-center justify-center hover:bg-[#2D3748] transition-colors"
          aria-label={isBusy ? "Stop build" : "Send prompt"}
        >
          {isBusy ? (
            <Square className="w-3.5 h-3.5 text-white fill-current" />
          ) : (
            <svg
              width="16"
              height="16"
              viewBox="0 0 14 14"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M12.5 1.5L6.5 7.5M12.5 1.5L8.5 12.5L6.5 7.5M12.5 1.5L1.5 5.5L6.5 7.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </Button>
      </div>
    </div>
  );
}

