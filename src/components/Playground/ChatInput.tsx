"use client";

import { useState, useRef, KeyboardEvent, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { useSSE } from "@/hooks/useSSE";
import { setSelectedNodeId } from "@/ast/visual-edit";
import { Plus, MessageSquare, Mic, Square, PencilRuler } from "lucide-react";
import { cn } from "@/lib/utils";
import { buildAllQuestionResponses } from "@/lib/utils/question-payload";
import { ModelFamilySelect } from "@/components/Playground/ModelFamilySelect";

const MAX_PROMPT_LENGTH = 10000;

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
    questions,
    questionAnswers,
    streamState,
    projectId: storeProjectId,
    chatId,
    clearQuestions,
    clearQuestionAnswers,
    setStreamState,
    setIsGenerating,
    setIsStreaming,
    isVisualEditEnabled,
    setVisualEditEnabled,
  } = usePlaygroundStore();
  const hasModalProgress = progressMode === "modal";
  const isAwaitingQuestion = streamState === "awaiting_question";
  const hasChoiceQuestions = questions.some(
    (q) => q.type === "mcq" || q.type === "multi_select",
  );
  const isPromptTooLong = inputValue.length > MAX_PROMPT_LENGTH;

  const previewStatus = usePreviewStore((state) => state.status);
  const isPreviewReady = previewStatus === "ready";
  // Use projectId from props or generate one
  // Line 27 - Move to useMemo or useState
  const effectiveProjectId = useMemo(
    () => projectId || `prj_${Date.now()}`,
    [projectId],
  );
  const { startStream, stopStreaming, sendMessage } =
    useSSE(effectiveProjectId);

  const handleSubmit = async () => {
    if (isAwaitingQuestion && hasChoiceQuestions) return;
    if (inputValue.length > MAX_PROMPT_LENGTH) return;

    // If awaiting questions, validate and submit answers
    if (isAwaitingQuestion) {
      const activeProjectId = projectId || storeProjectId;
      if (!activeProjectId || !chatId) {
        console.error("Missing projectId or chatId for question submission");
        return;
      }

      const chatInputText = inputValue.trim();

      // Validate all non-skippable questions have answers
      const currentAnswers = questionAnswers;
      const unansweredRequired = questions.filter(
        (q) => !q.isSkippable && !currentAnswers[q.q_id],
      );

      if (unansweredRequired.length > 0) {
        // Show validation error (UI managed)
        console.warn("Please answer all required questions");
        // TODO: Show UI error message
        return;
      }

      // Build responses for all answered questions
      const responses = buildAllQuestionResponses(
        activeProjectId,
        chatId,
        questions,
        currentAnswers,
      );

      // ChatInput is ALWAYS user_prompt
      const userInput = chatInputText || undefined;

      try {
        if (chatInputText) {
          usePlaygroundStore.getState().addMessage({
            id: `msg_user_${Date.now()}_${Math.random()
              .toString(36)
              .substr(2, 9)}`,
            role: "user",
            content: chatInputText,
            events: [
              {
                type: "text",
                content: chatInputText,
                timestamp: Date.now(),
              },
            ],
            timestamp: Date.now(),
          });
        }

        // Lock questions in UI and start /message SSE stream (same event handling as /stream)
        usePlaygroundStore
          .getState()
          .markQuestionsSubmitted(questions.map((q) => q.q_id));

        await sendMessage({
          project_id: activeProjectId,
          chat_id: chatId,
          responses,
          prompt: userInput,
        });

        setInputValue("");
        setStreamState("streaming");
      } catch (error) {
        console.error("Failed to submit question answers:", error);
        // TODO: Show error message to user
      }
      return;
    }

    // Normal prompt submission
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
      if (isPromptTooLong) return;
      handleSubmit();
    }
  };

  // Auto-resize textarea
  const handleInput = () => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
    }
  };

  const actionPillBase =
    "h-8 inline-flex items-center rounded-full border border-[#E3ECF5] bg-white text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors";
  const actionIconSize = "w-4 h-4";

  return (
    <div className={cn(isMobile ? "mx-4 mb-2" : "")}>
      <div
        className={cn(
          "bg-white border transition-colors",
          hasModalProgress
            ? "rounded-b-2xl rounded-t-none border-t-0"
            : "rounded-2xl",
          isPromptTooLong
            ? "border-[var(--n0-text-danger,#E5484D)]"
            : undefined,
        )}
      >
        {/* Input Area */}
        <div className="p-3">
          <textarea
            ref={textareaRef}
            value={inputValue}
            aria-invalid={isPromptTooLong || undefined}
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
            className="w-full resize-none outline-none text-sm text-[var(--n0-text-primary)] placeholder:text-[var(--n0-text-muted)] min-h-[44px] max-h-[160px]"
            rows={2}
          />
        </div>

        {/* Action Bar */}
        <div className="flex items-center justify-between px-3 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Add Attachment */}
            <button
              type="button"
              className={cn(actionPillBase, "w-8 justify-center")}
              aria-label="Add attachment"
            >
              <Plus className={actionIconSize} />
            </button>

            <ModelFamilySelect
              disabled={isStreaming || isGenerating}
              className={cn(
                "!h-8 !px-3 !text-sm max-w-[140px] truncate",
                "hover:!text-[#192028]",
              )}
            />

            {/* Discuss Mode */}
            {/* <button
            type="button"
            className={cn(actionPillBase, "gap-1.5 px-3 text-sm")}
          >
            <MessageSquare className={actionIconSize} />
            <span>Discuss</span>
          </button> */}

            <button
              type="button"
              onClick={handleVisualEditToggle}
              disabled={!isPreviewReady}
              className={cn(
                "h-8 inline-flex items-center gap-1.5 px-3 rounded-full border transition-colors text-sm",
                isVisualEditEnabled
                  ? "border-[#435260] bg-[#F0F5FA] text-[#192028]"
                  : "border-[#E3ECF5] bg-white text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028]",
                !isPreviewReady &&
                  "opacity-50 cursor-not-allowed hover:bg-transparent",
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
              <PencilRuler className={actionIconSize} />
              <span>Edit</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Voice Input */}
            <button className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] transition-colors">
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
                disabled={
                  isPromptTooLong ||
                  (isAwaitingQuestion
                    ? hasChoiceQuestions
                      ? true
                      : questions.some(
                          (q) => !q.isSkippable && !questionAnswers[q.q_id],
                        ) && !inputValue.trim()
                    : !inputValue.trim())
                }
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
      {isPromptTooLong ? (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between text-xs text-[var(--n0-text-danger,#E5484D)] px-1"
        >
          <span>
            Prompt exceeds the {MAX_PROMPT_LENGTH.toLocaleString()} characters
            limit.
          </span>
          <span className="tabular-nums">
            {inputValue.length.toLocaleString()} /{" "}
            {MAX_PROMPT_LENGTH.toLocaleString()}
          </span>
        </div>
      ) : null}
    </div>
  );
}
