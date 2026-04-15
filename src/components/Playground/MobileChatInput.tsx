"use client";

import { useSSE } from "@/hooks/useSSE";
import { usePlaygroundStore } from "@/stores/playground-store";
import { Mic, Plus } from "lucide-react";
import { KeyboardEvent, useMemo, useRef, useState } from "react";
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

  // Use projectId from props or generate one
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

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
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
          disabled={isGenerating || isStreaming}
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
          disabled={isGenerating || isStreaming}
        />

        {/* Right Button - Microphone Icon */}
        <Button
          variant={"icon-primary"}
          className="flex-shrink-0 mr-2 w-10 h-10 rounded-full bg-[#192028] flex items-center justify-center hover:bg-[#2D3748] transition-colors"
          aria-label="Voice input"
        >
          <Mic className="w-5 h-5 text-white" strokeWidth={2.5} />
        </Button>
      </div>
    </div>
  );
}

