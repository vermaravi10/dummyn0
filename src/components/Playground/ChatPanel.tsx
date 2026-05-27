"use client";

import { ChatMessage as ChatMessageType } from "@/components/Playground/types";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  isChatFeedSnapshot,
  type ChatFeedMessage,
  type ChatFeedQuestion,
} from "@/lib/api/chat-feed";
import { api } from "@/lib/api";
import { replaySnapshot } from "@/lib/replay-service";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import {
  EditTimelineInstance,
  SuggestionEntry,
  usePlaygroundStore,
} from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import {
  Brain,
  Ellipsis,
  Eye,
  History,
  Lightbulb,
  MessageSquare,
  SquareCode,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ChatInput } from "./ChatInput";
import { ChatMessage } from "./ChatMessage";
import { EditTimeline } from "./EditTimeline";
import { ErrorCard } from "./ErrorCard";
import { MobileChatInput } from "./MobileChatInput";
import { MultiselectModal } from "./MultiselectModal";
import { ProgressPanel } from "./ProgressPanel";
import { SuggestionChips } from "./SuggestionChips";
import { QuestionComponent } from "./QuestionComponents";
import { QuestionCarouselCard } from "./QuestionCarouselCard";
import type {
  QuestionContent,
  QuestionType,
} from "@/components/Playground/sse-types";

interface ChatPanelProps {
  isMobile?: boolean;
  projectId?: string;
}

function isBrowserReload() {
  if (typeof window === "undefined") return false;
  const [navigationEntry] = performance.getEntriesByType(
    "navigation",
  ) as PerformanceNavigationTiming[];
  return navigationEntry?.type === "reload";
}

function hasChatIdInUrl() {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get("chat_id")?.trim() ?? "";
    return chatId.length > 0;
  } catch {
    return false;
  }
}

function getChatIdFromUrl() {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get("chat_id")?.trim() ?? "";
    return chatId || null;
  } catch {
    return null;
  }
}

function mapFeedQuestionType(questionType: ChatFeedQuestion["questionType"]) {
  if (questionType === "single_select") return "mcq" as const;
  if (questionType === "multi_select") return "multi_select" as const;
  if (questionType === "form") return "form" as const;
  return "open_ended" as const;
}

function buildFeedQuestionContent(
  type: QuestionType,
  question: ChatFeedQuestion,
): QuestionContent {
  if (type === "mcq" || type === "multi_select") {
    return {
      options: question.options.map((option) => option.label),
    };
  }
  if (type === "form") {
    return {
      fields: [],
    };
  }
  return {};
}

function getFeedQuestionAnswer(question: ChatFeedQuestion) {
  const type = mapFeedQuestionType(question.questionType);
  const hasAnswer =
    typeof question.answer === "string" && question.answer.trim().length > 0;
  const selectedOptions = question.selectedOptions ?? [];

  if (type === "mcq") {
    if (hasAnswer) {
      return {
        type,
        selectedOption: question.answer ?? "",
        skipped: false,
      };
    }
    return !question.required
      ? {
          type,
          selectedOption: "",
          skipped: true,
        }
      : null;
  }

  if (type === "multi_select") {
    if (selectedOptions.length > 0 || hasAnswer) {
      return {
        type,
        selectedOptions:
          selectedOptions.length > 0
            ? selectedOptions
            : (question.answer
                ?.split(",")
                .map((item) => item.trim())
                .filter(Boolean) ?? []),
        skipped: false,
      };
    }
    return !question.required
      ? {
          type,
          selectedOptions: [],
          skipped: true,
        }
      : null;
  }

  if (type === "form") {
    return !question.required
      ? {
          type,
          answers: [],
          skipped: true,
        }
      : null;
  }

  if (hasAnswer) {
    return {
      type,
      answer: question.answer ?? "",
      skipped: false,
    };
  }
  return !question.required
    ? {
        type,
        answer: "",
        skipped: true,
      }
    : null;
}

function clearReloadFeedState() {
  usePlaygroundStore.setState({
    messages: [],
    progressInstances: [],
    currentProgressBaseline: null,
    progressMode: null,
    progressSteps: [],
    currentStepId: null,
    progressInitTimestamp: null,
    inlineProgressSteps: [],
    editTimelineInstances: [],
    currentEditTimelineBaseline: null,
    editTimeline: [],
    editTimelineInitTimestamp: null,
    suggestions: [],
    errors: [],
    thinkingEntries: [],
    thinkingDuration: null,
    questions: [],
    questionAnswers: {},
    submittedQuestionIds: {},
    streamState: "completed",
    currentQuestionBatchId: null,
    previewMode: "live",
    timelineBuildSelection: null,
  });
}

export function ChatPanel({ isMobile = false, projectId }: ChatPanelProps) {
  const {
    messages,
    progressMode,
    thinkingEntries,
    setProjectId,
    progressInitTimestamp,
    editTimeline,
    editTimelineInitTimestamp,
    suggestions,
    errors,
    progressInstances,
    editTimelineInstances,
    questions,
    submittedQuestionIds,
    chatId,
    isStreaming,
    isGenerating,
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
  const requestedFeedKeyRef = useRef<string | null>(null);
  const clearedFeedProjectRef = useRef<string | null>(null);
  const checkedReloadFeedRef = useRef(false);
  const [isHydratingFeed, setIsHydratingFeed] = useState(false);

  useEffect(() => {
    const urlChatId = getChatIdFromUrl();
    if (!isBrowserReload() && !urlChatId) return;
    if (checkedReloadFeedRef.current) return;
    if (!projectId) return;
    if (urlChatId && chatId !== urlChatId) {
      // Wait until ProjectPage syncs URL chat_id into store.
      return;
    }
    if (!chatId) {
      console.warn("[ChatPanel] Feed hydration skipped: missing chat id");
      return;
    }
    checkedReloadFeedRef.current = true;
    if (isStreaming || isGenerating) return;

    const feedKey = `${projectId}:${chatId}`;
    if (requestedFeedKeyRef.current === feedKey) {
      return;
    }

    const hydrateFromFeed = async () => {
      requestedFeedKeyRef.current = feedKey;
      if (clearedFeedProjectRef.current !== feedKey) {
        clearReloadFeedState();
        clearedFeedProjectRef.current = feedKey;
      }
      setIsHydratingFeed(true);

      const feedResult = await api.chatFeed.getChatFeed(chatId);

      if (!feedResult.ok) {
        setIsHydratingFeed(false);
        console.warn(
          "[ChatPanel] Failed to hydrate chat feed",
          feedResult.error,
        );
        return;
      }

      if (isChatFeedSnapshot(feedResult.data)) {
        await replaySnapshot(
          feedResult.data as Parameters<typeof replaySnapshot>[0],
        );
        setIsHydratingFeed(false);
        return;
      }

      const feedMessages = feedResult.data
        .filter(
          (item): item is ChatFeedMessage => item.itemType === "chat_message",
        )
        .filter((message) => {
          const hasContent =
            typeof message.content === "string" &&
            message.content.trim().length > 0;
          const hasRenderableEvents = message.events.some(
            (event) =>
              typeof event.content === "string" &&
              event.content.trim().length > 0,
          );
          const hasQuestions = (message.questions?.length ?? 0) > 0;
          return hasContent || hasRenderableEvents || hasQuestions;
        })
        .map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content || "",
          events: message.events.filter(
            (event) =>
              typeof event.content === "string" &&
              event.content.trim().length > 0,
          ),
          timestamp: message.timestamp,
          isStreaming: false,
        }));

      const hydratedQuestions = feedResult.data
        .filter(
          (item): item is ChatFeedMessage => item.itemType === "chat_message",
        )
        .flatMap((message) => {
          const batchId = `chat_feed_questions_${message.id}`;
          return (message.questions ?? []).map((question, index) => {
            const type = mapFeedQuestionType(question.questionType);
            const optionIdByLabel = question.options.reduce<
              Record<string, string>
            >((acc, option) => {
              if (option.optionId) acc[option.label] = option.optionId;
              return acc;
            }, {});
            const qId = `${question.questionId}__${batchId}`;
            return {
              storeQuestion: {
                q_id: qId,
                backendQId: question.questionId,
                type,
                label: question.question,
                isSkippable: !question.required,
                content: buildFeedQuestionContent(type, question),
                optionIdByLabel:
                  Object.keys(optionIdByLabel).length > 0
                    ? optionIdByLabel
                    : undefined,
                eventType: "chat.question" as const,
                batchId,
                timestamp: message.timestamp + index + 1,
              },
              answer: getFeedQuestionAnswer(question),
            };
          });
        });

      const questionAnswers = hydratedQuestions.reduce<
        ReturnType<typeof usePlaygroundStore.getState>["questionAnswers"]
      >((acc, item) => {
        if (item.answer) {
          acc[item.storeQuestion.q_id] = item.answer;
        }
        return acc;
      }, {});
      const submittedQuestionIds = hydratedQuestions.reduce<
        ReturnType<typeof usePlaygroundStore.getState>["submittedQuestionIds"]
      >((acc, item) => {
        if (item.answer) {
          acc[item.storeQuestion.q_id] = true;
        }
        return acc;
      }, {});
      const hasPendingQuestion = hydratedQuestions.some(
        (item) => !item.answer && !item.storeQuestion.isSkippable,
      );

      const editTimelineInstances: EditTimelineInstance[] = feedResult.data
        .filter((item) => item.itemType === "timeline_group")
        .map((group) => {
          const entries = group.events.map((event, index) => ({
            id: `${group.id}_${index}`,
            type:
              group.status === "in_progress"
                ? ("start" as const)
                : ("end" as const),
            path: event.fileName,
            timestamp: group.timestamp + index,
            duration_ms:
              typeof group.durationMs === "number" && group.events.length > 0
                ? Math.floor(group.durationMs / group.events.length)
                : undefined,
            status:
              group.status === "failed"
                ? ("failed" as const)
                : ("passed" as const),
            content: event.content || event.diffPreview.join("\n"),
            oldContent: event.oldContent,
            lineCount: event.lineCount,
            fromFeed: true,
            baselineTimestamp: group.timestamp,
          }));

          return {
            id: `edit_timeline_${group.timestamp}`,
            baselineTimestamp: group.timestamp,
            entries,
            initTimestamp: entries[0]?.timestamp ?? group.timestamp,
          };
        });

      const allEditEntries = editTimelineInstances.flatMap(
        (instance) => instance.entries,
      );

      usePlaygroundStore.setState({
        messages: feedMessages,
        questions: hydratedQuestions.map((item) => item.storeQuestion),
        questionAnswers,
        submittedQuestionIds,
        currentQuestionBatchId: null,
        streamState: hasPendingQuestion ? "awaiting_question" : "completed",
        editTimelineInstances,
        currentEditTimelineBaseline:
          editTimelineInstances[editTimelineInstances.length - 1]
            ?.baselineTimestamp ?? null,
        editTimeline: allEditEntries,
        editTimelineInitTimestamp:
          editTimelineInstances[0]?.initTimestamp ?? null,
      });
      setIsHydratingFeed(false);
    };

    hydrateFromFeed();

    return () => {
      setIsHydratingFeed(false);
    };
  }, [chatId, isGenerating, isStreaming, projectId]);

  // Create unified timeline sorted by timestampchat
  type TimelineItem =
    | {
        type: "message";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        message: ChatMessageType;
      }
    | {
        type: "progress";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        baselineTimestamp?: number;
      }
    | {
        type: "editTimeline";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        baselineTimestamp?: number;
      }
    | {
        type: "suggestion";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        suggestion: SuggestionEntry;
      }
    | {
        type: "error";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        message: string;
        details?: string;
      }
    | {
        type: "question";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        q_id: string;
        questionType: string;
        label: string;
        isSkippable: boolean;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        content: any;
        eventType: "chat.question" | "chat.suggestion";
      }
    | {
        type: "questionCarousel";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        batchId: string;
      }
    | {
        type: "thinking";
        id: string;
        timestamp: number;
        arrivalIndex: number;
        isActive: boolean;
        durationMs: number | null;
      };

  const timelineItems: TimelineItem[] = [];
  let arrivalIndex = 0;

  // Add messages
  messages?.forEach((message) => {
    timelineItems.push({
      type: "message",
      id: message.id,
      timestamp: message.timestamp,
      arrivalIndex: arrivalIndex++,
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
        arrivalIndex: arrivalIndex++,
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
        arrivalIndex: arrivalIndex++,
        baselineTimestamp: instance.baselineTimestamp,
      });
    }
  });

  // Legacy support - also add current progress/edit timeline if they exist
  if (progressMode === "inline" && progressInitTimestamp) {
    // Check if already added from instances
    const alreadyAdded = timelineItems.some(
      (item) =>
        item.type === "progress" && item.timestamp === progressInitTimestamp,
    );
    if (!alreadyAdded) {
      timelineItems.push({
        type: "progress",
        id: "progress_inline_legacy",
        timestamp: progressInitTimestamp,
        arrivalIndex: arrivalIndex++,
      });
    }
  }

  if (editTimeline?.length > 0 && editTimelineInitTimestamp) {
    // Check if already added from instances
    const alreadyAdded = timelineItems.some(
      (item) =>
        item.type === "editTimeline" &&
        item.timestamp === editTimelineInitTimestamp,
    );
    if (!alreadyAdded) {
      timelineItems.push({
        type: "editTimeline",
        id: "edit_timeline_legacy",
        timestamp: editTimelineInitTimestamp,
        arrivalIndex: arrivalIndex++,
      });
    }
  }

  // Add suggestions
  suggestions?.forEach((suggestion) => {
    timelineItems?.push({
      type: "suggestion",
      id: suggestion?.id,
      timestamp: suggestion?.timestamp,
      arrivalIndex: arrivalIndex++,
      suggestion,
    });
  });

  // Add errors
  errors?.forEach((error) => {
    timelineItems?.push({
      type: "error",
      id: error?.id,
      timestamp: error?.timestamp,
      arrivalIndex: arrivalIndex++,
      message: error?.message,
      details: error?.details,
    });
  });

  const choiceQuestions = (questions || []).filter(
    (question) => question.type === "mcq" || question.type === "multi_select",
  );
  const choiceQuestionsByBatch = choiceQuestions.reduce<
    Record<string, typeof choiceQuestions>
  >((acc, question) => {
    const batchId = question.batchId || "legacy_batch";
    if (!acc[batchId]) acc[batchId] = [];
    acc[batchId].push(question);
    return acc;
  }, {});
  const nonChoiceQuestions = (questions || []).filter(
    (question) => question.type !== "mcq" && question.type !== "multi_select",
  );

  // Add non-choice questions in arrival order
  nonChoiceQuestions.forEach((question) => {
    timelineItems.push({
      type: "question",
      id: question.q_id,
      timestamp: question.timestamp,
      arrivalIndex: arrivalIndex++,
      q_id: question.q_id,
      questionType: question.type,
      label: question.label,
      isSkippable: question.isSkippable,
      content: question.content,
      eventType: question.eventType,
    });
  });

  Object.entries(choiceQuestionsByBatch).forEach(
    ([batchId, batchQuestions]) => {
      if (batchQuestions.length === 0) return;
      const firstTimestamp = Math.min(
        ...batchQuestions.map((question) => question.timestamp),
      );
      timelineItems.push({
        type: "questionCarousel",
        id: `question_carousel_${batchId}`,
        timestamp: Number.isFinite(firstTimestamp)
          ? firstTimestamp
          : Date.now(),
        arrivalIndex: arrivalIndex++,
        batchId,
      });
    },
  );

  // Add thinking entries so repeated thinking.start/end cycles appear in timeline.
  thinkingEntries?.forEach((entry) => {
    timelineItems.push({
      type: "thinking",
      id: entry.id,
      timestamp: entry.timestamp,
      arrivalIndex: arrivalIndex++,
      isActive: entry.isActive,
      durationMs: entry.durationMs,
    });
  });

  // Sort by timestamp
  timelineItems?.sort((a, b) => {
    const ta = Number.isFinite(a.timestamp)
      ? a.timestamp
      : Number.MAX_SAFE_INTEGER;
    const tb = Number.isFinite(b.timestamp)
      ? b.timestamp
      : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return a.arrivalIndex - b.arrivalIndex;
  });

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
  }, [
    messages,
    progressMode,
    editTimeline,
    suggestions,
    errors,
    questions,
    thinkingEntries,
  ]);

  const formatThoughtDuration = (durationMs: number | null) => {
    if (durationMs === null || !Number.isFinite(durationMs)) return null;
    const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
    if (totalSeconds < 60) {
      return `${totalSeconds} second${totalSeconds === 1 ? "" : "s"}`;
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (seconds === 0) {
      return `${minutes} minute${minutes === 1 ? "" : "s"}`;
    }
    return `${minutes} minute${minutes === 1 ? "" : "s"} ${seconds} second${
      seconds === 1 ? "" : "s"
    }`;
  };

  const formatThoughtDurationShort = (durationMs: number | null) => {
    if (durationMs === null || !Number.isFinite(durationMs)) return null;
    const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
    if (totalSeconds < 60) {
      return `${totalSeconds} Sec`;
    }
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (seconds === 0) {
      return `${minutes} Min`;
    }
    return `${minutes} Min ${seconds} Sec`;
  };

  return (
    <div
      className={cn(
        "flex flex-col h-full",
        // Desktop: transparent so the shared auth-surface gradient on <main>
        // shows through. Mobile: transparent over the same gradient backdrop.
        isMobile
          ? "bg-transparent"
          : "bg-transparent border-[var(--n0-border-primary)]",
      )}
    >
      {/* Messages Area */}
      <ScrollArea
        ref={scrollAreaRef}
        className="flex-1"
        scrollbarThumbClassName="!bg-[#3A3F47]/55 hover:!bg-[#3A3F47]/75"
      >
        <div
          ref={scrollRef}
          className={cn(
            "flex flex-col min-w-0",
            isMobile ? "px-3 py-3 pb-4" : "px-4 py-3 pb-5 pr-4",
          )}
        >
          {(messages?.length ?? 0) === 0 &&
          progressMode !== "inline" &&
          (editTimeline?.length ?? 0) === 0 &&
          (suggestions?.length ?? 0) === 0 &&
          (errors?.length ?? 0) === 0 &&
          (thinkingEntries?.length ?? 0) === 0 &&
          (questions?.length ?? 0) === 0 ? (
            <div className="flex-1 flex items-center justify-center text-[var(--n0-text-muted)] text-sm py-8">
              {isHydratingFeed
                ? "Loading chat history..."
                : "Start a conversation to begin building..."}
            </div>
          ) : (
            <>
              <div className="space-y-4 min-w-0">
                {(timelineItems ?? []).map((item) => {
                  let renderedItem: React.ReactNode = null;
                  switch (item?.type) {
                    case "message":
                      renderedItem = <ChatMessage message={item?.message} />;
                      break;
                    case "progress": {
                      // Find the instance for this progress item
                      const instance = progressInstances?.find(
                        (inst) => inst.id === item?.id,
                      );
                      if (!instance || instance.steps.length === 0) break;
                      // Deep copy steps to ensure isolation
                      const isolatedSteps = instance.steps.map((s) => ({
                        ...s,
                      }));
                      renderedItem = (
                        <ProgressPanel
                          mode="inline"
                          instanceId={instance.id}
                          instanceSteps={isolatedSteps}
                          instanceMode={instance.mode}
                        />
                      );
                      break;
                    }
                    case "editTimeline": {
                      // Find the instance for this edit timeline item
                      const instance = editTimelineInstances?.find(
                        (inst) => inst.id === item?.id,
                      );
                      if (!instance || instance.entries.length === 0) break;
                      // Deep copy entries to ensure isolation
                      const isolatedEntries = instance.entries.map((e) => ({
                        ...e,
                      }));
                      renderedItem = (
                        <EditTimeline
                          instanceId={instance.id}
                          instanceEntries={isolatedEntries}
                        />
                      );
                      break;
                    }
                    case "suggestion":
                      renderedItem = (
                        <SuggestionChips suggestionId={item?.suggestion?.id} />
                      );
                      break;
                    case "error":
                      renderedItem = (
                        <div className="flex w-full justify-start">
                          <div className="max-w-[85%] min-w-0">
                            <ErrorCard
                              message={item?.message}
                              details={item?.details}
                              isMobile={isMobile}
                            />
                          </div>
                        </div>
                      );
                      break;
                    case "question":
                      renderedItem = (
                        <div>
                          <QuestionComponent
                            q_id={item?.q_id}
                            type={item?.questionType as any}
                            label={item?.label}
                            isSkippable={item?.isSkippable}
                            content={item?.content}
                            eventType={item?.eventType}
                            isSubmitted={!!submittedQuestionIds[item.q_id]}
                          />
                        </div>
                      );
                      break;
                    case "questionCarousel":
                      renderedItem = (
                        <div>
                          <QuestionCarouselCard
                            questions={
                              (choiceQuestionsByBatch[item.batchId] ||
                                []) as any
                            }
                          />
                        </div>
                      );
                      break;
                    case "thinking":
                      renderedItem = (
                        <div className="my-1 py-2 flex items-center gap-1 text-[var(--n0-text-secondary)] text-sm">
                          {item.isActive ? (
                            <>
                              <span className="inline-flex items-center justify-center text-[var(--n0-text-primary)]">
                                <Brain className="h-4 w-4" strokeWidth={2} />
                              </span>
                              <span>Thinking...</span>
                            </>
                          ) : (
                            <>
                              <span className="inline-flex items-center justify-center text-[var(--n0-text-primary)]">
                                <Lightbulb
                                  className="h-5 w-5"
                                  strokeWidth={2}
                                />
                              </span>
                              <span className="text-[15px] font-medium tracking-[-0.01em] text-[var(--n0-text-secondary)]">
                                {`Thought for ${
                                  formatThoughtDurationShort(item.durationMs) ??
                                  "a moment"
                                }`}
                              </span>
                            </>
                          )}
                        </div>
                      );
                      break;
                    default:
                      renderedItem = null;
                  }
                  return renderedItem ? (
                    <div key={item?.id} className="min-w-0 break-words">
                      {renderedItem}
                    </div>
                  ) : null;
                })}
              </div>

              {/* Bottom marker for auto-scroll */}
              <div ref={bottomMarkerRef} className="h-3 shrink-0" />
            </>
          )}
        </div>
      </ScrollArea>

      {/* Input Area */}
      <div
        className={cn(
          "flex-shrink-0",
          isMobile ? "px-3 pb-3 pt-2" : "p-4 pt-2",
        )}
      >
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
                : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
            )}
            aria-label="Chat"
          >
            <MessageSquare
              className={cn(
                "w-5 h-5",
                mobileView === "chat"
                  ? "text-[var(--n0-text-strong)]"
                  : "text-[var(--n0-text-secondary)]",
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
                : "text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]",
            )}
            aria-label="Preview"
          >
            <Eye
              className={cn(
                "w-5 h-5",
                mobileView === "preview"
                  ? "text-[var(--n0-text-strong)]"
                  : "text-[var(--n0-text-secondary)]",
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
                "opacity-50 cursor-not-allowed hover:text-[var(--n0-text-secondary)]",
            )}
            aria-label={isFilesystemEmpty ? "Code (Restricted)" : "Code"}
          >
            <SquareCode
              className={cn(
                "w-5 h-5",
                mobileView === "code"
                  ? "text-[var(--n0-text-strong)]"
                  : "text-[var(--n0-text-secondary)]",
                isFilesystemEmpty && "opacity-50",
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
