"use client";

import {
  useState,
  useRef,
  KeyboardEvent,
  useLayoutEffect,
} from "react";
import { Button } from "@/components/ui/button";
import { usePlaygroundStore } from "@/stores/playground-store";
import { useSSE } from "@/hooks/useSSE";
import { useCodeStore } from "@/stores/code-store";
import { Plus, Mic, Square, ArrowLeft, CodeXml, X, Files } from "lucide-react";
// import { Plus, MessageSquare, Mic, Square } from "lucide-react";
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
  const previousHeightRef = useRef<number>(72);
  const measureRef = useRef<HTMLTextAreaElement | null>(null);
  const lastSubmittedPromptRef = useRef<{ text: string; at: number } | null>(
    null,
  );
  const [isFocused, setIsFocused] = useState(false);
  const {
    inputValue,
    setInputValue,
    isGenerating,
    isStreaming,
    progressMode,
    progressSteps,
    inlineProgressSteps,
    questions,
    questionAnswers,
    streamState,
    projectId: storeProjectId,
    chatId,
    setStreamState,
    mentionedFiles,
    removeMentionedFile,
    clearMentionedFiles,
    setDesktopContentView,
    setMobileView,
    closeTimelineBuildPreview,
  } = usePlaygroundStore();
  const hasModalProgress = progressMode === "modal";
  const isAwaitingQuestion = streamState === "awaiting_question";
  const hasChoiceQuestions = questions.some(
    (q) => q.type === "mcq" || q.type === "multi_select",
  );
  const isPromptTooLong = inputValue.length > MAX_PROMPT_LENGTH;
  const isBusy = isStreaming || isGenerating;
  const buildStep =
    inlineProgressSteps.find((step) => step.id === "build") ??
    progressSteps.find((step) => step.id === "build");
  const canCancelBuild =
    isBusy &&
    buildStep?.status !== "completed" &&
    buildStep?.status !== "failed";

  // Use projectId from props or generate one
  // Line 27 - Move to useMemo or useState
  const [generatedId] = useState(() => `prj_${Date.now()}`);
  const effectiveProjectId = projectId || generatedId;

  const { startStream, stopStreaming, sendMessage } =
    useSSE(effectiveProjectId);
  const { getFilesystemSnapshot, openOnlyFile } = useCodeStore();

  function buildPromptWithMentions(input: string) {
    const base = input.trim();
    if (mentionedFiles.length === 0) return base;
    const snapshot = getFilesystemSnapshot();
    const normalize = (value: string) =>
      value.replace(/\\/g, "/").replace(/^\.?\//, "");
    const fileSections = mentionedFiles.map((file) => {
      const resolved = file.resolvedPath || file.path;
      const normalized = normalize(resolved);
      const fileContent =
        snapshot.get(normalized) ??
        snapshot.get(file.path) ??
        "";
      return [
        `File: ${resolved}`,
        "```",
        fileContent || "// file content not available",
        "```",
      ].join("\n");
    });
    const contextBlock = `Files Context:\n\n${fileSections.join("\n\n")}`;
    if (!base) return contextBlock;
    return `${contextBlock}\n\nUser Request:\n${base}`;
  }

  const handleBackFromMention = () => {
    closeTimelineBuildPreview();
    setDesktopContentView("preview");
    setMobileView("preview");
  };

  const handleCodeFromMention = () => {
    const first = mentionedFiles[0];
    if (!first) return;
    const filePath = first.resolvedPath || first.path;
    if (!filePath) return;
    closeTimelineBuildPreview();
    openOnlyFile(filePath);
    setDesktopContentView("code");
    setMobileView("code");
  };

  const isDuplicatePromptSubmit = (text: string) => {
    const normalized = text.trim();
    if (!normalized) return false;
    const previous = lastSubmittedPromptRef.current;
    const now = Date.now();
    if (
      previous &&
      previous.text === normalized &&
      now - previous.at < 1200
    ) {
      return true;
    }
    lastSubmittedPromptRef.current = { text: normalized, at: now };
    return false;
  };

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
      const promptWithMentions = buildPromptWithMentions(chatInputText);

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
        if (chatInputText && !isDuplicatePromptSubmit(chatInputText)) {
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
          prompt: promptWithMentions || userInput,
        });

        setInputValue("");
        clearMentionedFiles();
        setStreamState("streaming");
      } catch (error) {
        console.error("Failed to submit question answers:", error);
        // TODO: Show error message to user
      }
      return;
    }

    // Normal prompt submission
    if (!inputValue.trim() || isBusy) return;

    const prompt = inputValue.trim();
    const promptWithMentions = buildPromptWithMentions(prompt);
    if (isDuplicatePromptSubmit(prompt)) return;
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
    await startStream(promptWithMentions || prompt);
    clearMentionedFiles();
  };

  const handleStop = async () => {
    const timestamp = Date.now();
    const store = usePlaygroundStore.getState();
    const cancelPrompt = "Build Cancelled";
    store.addMessage({
      id: `msg_user_build_cancel_${timestamp}`,
      role: "user",
      content: cancelPrompt,
      events: [
        {
          type: "text",
          content: cancelPrompt,
          timestamp,
        },
      ],
      timestamp,
    });

    const cancelResult = await stopStreaming();
    const apiMessage = cancelResult.message?.trim();
    const cancelMessage = apiMessage
      ? `${apiMessage}`
      : cancelPrompt;
    store.setIsStreaming(false);
    store.setIsGenerating(false);
    store.setStreamState("completed");
    store.addMessage({
      id: `msg_assistant_build_cancel_${timestamp}`,
      role: "assistant",
      content: cancelPrompt,
      events: [
        {
          type: "text",
          content: cancelMessage,
          timestamp,
        },
      ],
      timestamp,
      isStreaming: false,
    });
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (isPromptTooLong) return;
      handleSubmit();
    }
  };

  // Resize using a hidden mirror textarea to avoid touching the live element
  // with `height: auto` during typing, which can cause paint jitter.
  const resizeTextarea = (animate: boolean) => {
    const textarea = textareaRef.current;
    const measureEl = measureRef.current;
    if (!textarea || !measureEl) return;

    const minHeight = 72;
    const maxHeight = 160;
    const styles = window.getComputedStyle(textarea);

    measureEl.style.width = `${textarea.clientWidth}px`;
    measureEl.style.font = styles.font;
    measureEl.style.fontFamily = styles.fontFamily;
    measureEl.style.fontSize = styles.fontSize;
    measureEl.style.fontWeight = styles.fontWeight;
    measureEl.style.fontStyle = styles.fontStyle;
    measureEl.style.lineHeight = styles.lineHeight;
    measureEl.style.letterSpacing = styles.letterSpacing;
    measureEl.style.padding = styles.padding;
    measureEl.style.border = styles.border;
    measureEl.style.boxSizing = styles.boxSizing;
    measureEl.value = textarea.value || "";

    const nextHeight = Math.min(
      Math.max(measureEl.scrollHeight, minHeight),
      maxHeight,
    );

    textarea.style.overflowY = nextHeight >= maxHeight ? "auto" : "hidden";

    if (!animate) {
      const previousTransition = textarea.style.transition;
      textarea.style.transition = "none";
      textarea.style.height = `${nextHeight}px`;
      void textarea.offsetHeight;
      textarea.style.transition = previousTransition;
    } else {
      textarea.style.height = `${nextHeight}px`;
    }

    previousHeightRef.current = nextHeight;
  };

  useLayoutEffect(() => {
    const measureEl = document.createElement("textarea");
    measureEl.setAttribute("aria-hidden", "true");
    measureEl.tabIndex = -1;
    measureEl.style.position = "absolute";
    measureEl.style.visibility = "hidden";
    measureEl.style.pointerEvents = "none";
    measureEl.style.left = "-9999px";
    measureEl.style.top = "0";
    measureEl.style.height = "0";
    measureEl.style.overflow = "hidden";
    measureEl.style.whiteSpace = "pre-wrap";
    measureEl.style.wordWrap = "break-word";
    document.body.appendChild(measureEl);
    measureRef.current = measureEl;

    return () => {
      if (measureRef.current?.parentNode) {
        measureRef.current.parentNode.removeChild(measureRef.current);
      }
      measureRef.current = null;
    };
  }, []);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "72px";
    textarea.style.overflowY = "hidden";
    previousHeightRef.current = 72;
    resizeTextarea(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    resizeTextarea(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputValue]);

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
          {mentionedFiles.length > 0 ? (
           <div className="mb-2 flex flex-col gap-2">

        {/* Top Actions */}
        <div className="mb-2 flex flex-wrap gap-2">
        {/* Back Button */}
        <button
          type="button"
          onClick={handleBackFromMention}
          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs text-[var(--Text-n0-color-text-primary, #192028)] bg-[var(--n0-bg-hover)] font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#2A3643]" />
          Back
        </button>

        {/* Code Button */}
        <button
          type="button"
          onClick={handleCodeFromMention}
          className="inline-flex items-center gap-1 px-3 py-1 text-xs text-[var(--Text-n0-color-text-primary, #192028)] rounded-full border-[var(--n0-border-primary)] bg-[var(--n0-bg-hover)] font-semibold"
        >
          <CodeXml className="w-3.5 h-3.5 text-[#2A3643]" />
          Code
        </button>
        </div>

        {/* File Chips (NEW ROW) */}
        <div className="mb-2 flex flex-wrap gap-2">
          {mentionedFiles.map((file) => (
            <button
              key={file.resolvedPath}
              type="button"
              className="flex items-center justify-center gap-1 px-1 py-[2px] rounded-2xl border border-[#E8E9EA] bg-[#F7F9FF] hover:bg-[#EEF2FF]"
              title={file.resolvedPath}
            >
              <Files className="w-3 h-3 text-blue-500" />

              {/* file name */}
              <span className="text-[11px] text-blue-600 truncate max-w-[180px]">
                {file.label}
              </span>

              {/* cancel icon */}
              <X className="w-3 h-3 text-blue-500 hover:text-red-500" onClick={() => removeMentionedFile(file.resolvedPath)} />
            </button>
          ))}
        </div>
      </div>
          ) : null}
          <textarea
            ref={textareaRef}
            value={inputValue}
            aria-invalid={isPromptTooLong || undefined}
            onChange={(e) => {
              setInputValue(e.target.value);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={
              isMobile
                ? "Ask N0, What changes you need ?"
                : "What do you want me to build ?"
            }
            className="block w-full resize-none outline-none text-sm leading-6 text-[var(--n0-text-primary)] placeholder:text-[var(--n0-text-muted)] min-h-[72px] max-h-[160px] transition-[height] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            rows={3}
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
              disabled={isBusy}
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

          </div>

          <div className="flex items-center gap-2">
            {/* Voice Input */}
            <button className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)] transition-colors">
              <Mic className="w-4 h-4" />
            </button>

            {/* Submit/Stop Button */}
            {canCancelBuild ? (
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
                  isBusy ||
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
