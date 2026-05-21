"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildAllQuestionResponses } from "@/lib/utils/question-payload";
import { useSSE } from "@/hooks/useSSE";
import { usePlaygroundStore } from "@/stores/playground-store";
import {
  QuestionType,
  QuestionContent,
} from "@/components/Playground/sse-types";
import { ChevronLeft } from "lucide-react";
import { useCollapsibleFocus } from "./use-collapsible-focus";

type ChoiceQuestion = {
  q_id: string;
  type: QuestionType;
  label: string;
  isSkippable: boolean;
  content: QuestionContent;
  optionIdByLabel?: Record<string, string>;
};

interface QuestionCarouselCardProps {
  questions: ChoiceQuestion[];
}

function SingleChoiceQuestion({ question }: { question: ChoiceQuestion }) {
  const { questionAnswers, setQuestionAnswer } = usePlaygroundStore();
  const options = Array.isArray((question.content as any)?.options)
    ? ((question.content as any).options as string[])
    : [];
  const currentAnswer = questionAnswers[question.q_id] as
    | { type: "mcq"; selectedOption: string; skipped: boolean }
    | undefined;

  return (
    <div className="space-y-1">
      {options.map((option) => {
        const selected =
          currentAnswer?.selectedOption === option && !currentAnswer?.skipped;
        return (
          <button
            key={option}
            type="button"
            onClick={() =>
              setQuestionAnswer(question.q_id, {
                type: "mcq",
                selectedOption: selected ? "" : option,
                skipped: false,
              })
            }
            className={cn(
              "w-full px-1 py-2.5 text-left rounded-lg transition-colors",
              "flex items-center gap-3 hover:bg-[var(--n0-bg-hover)]",
            )}
          >
            <span
              className={cn(
                "h-5 w-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors",
                selected ? "border-[#192028]" : "border-[#CDD3DA]",
              )}
            >
              {selected && (
                <span className="h-2.5 w-2.5 rounded-full bg-[#192028]" />
              )}
            </span>
            <span className="text-[14px] leading-6 text-[#192028]">
              {option}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function MultiChoiceQuestion({ question }: { question: ChoiceQuestion }) {
  const { questionAnswers, setQuestionAnswer } = usePlaygroundStore();
  const options = Array.isArray((question.content as any)?.options)
    ? ((question.content as any).options as string[])
    : [];
  const currentAnswer = questionAnswers[question.q_id] as
    | { type: "multi_select"; selectedOptions: string[]; skipped: boolean }
    | undefined;
  const selectedOptions = currentAnswer?.selectedOptions || [];

  return (
    <div className="space-y-1">
      {options.map((option) => {
        const selected =
          selectedOptions.includes(option) && !currentAnswer?.skipped;
        return (
          <button
            key={option}
            type="button"
            onClick={() => {
              const nextSelected = selected
                ? selectedOptions.filter((entry) => entry !== option)
                : [...selectedOptions, option];
              setQuestionAnswer(question.q_id, {
                type: "multi_select",
                selectedOptions: nextSelected,
                skipped: false,
              });
            }}
            className={cn(
              "w-full px-1 py-2.5 text-left rounded-lg transition-colors",
              "flex items-center gap-3 hover:bg-[var(--n0-bg-hover)]",
            )}
          >
            <span
              className={cn(
                "h-5 w-5 rounded-[6px] border-2 flex items-center justify-center shrink-0 transition-colors",
                selected ? "border-[#192028] bg-[#192028]" : "border-[#CDD3DA]",
              )}
            >
              {selected && (
                <svg
                  className="h-3.5 w-3.5 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                >
                  <path
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}
            </span>
            <span className="text-[14px] leading-6 text-[#192028]">
              {option}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function QuestionCarouselCard({ questions }: QuestionCarouselCardProps) {
  const {
    projectId,
    chatId,
    conversationId,
    questionAnswers,
    submittedQuestionIds,
    markQuestionsSubmitted,
    streamState,
    setQuestionAnswer,
  } = usePlaygroundStore();
  const { sendMessage } = useSSE(projectId || `prj_${Date.now()}`);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isReviewStep, setIsReviewStep] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const containerRef = useCollapsibleFocus(!collapsed);

  const submitted = useMemo(
    () => questions.every((question) => !!submittedQuestionIds[question.q_id]),
    [questions, submittedQuestionIds],
  );

  useEffect(() => {
    if (!submitted) {
      setCollapsed(false);
      setCurrentIndex(0);
      setIsReviewStep(false);
    }
  }, [submitted, questions.length]);

  if (questions.length === 0) return null;

  const currentQuestion = questions[currentIndex];
  const firstQuestionLabel = questions[0]?.label || "";
  const currentAnswer = questionAnswers[currentQuestion.q_id];
  const allRequiredAnswered = questions.every((question) => {
    if (question.isSkippable) return true;
    const answer = questionAnswers[question.q_id];
    if (!answer) return false;
    if (answer.skipped) return false;
    if (answer.type === "mcq") return Boolean(answer.selectedOption);
    if (answer.type === "multi_select")
      return answer.selectedOptions.length > 0;
    return true;
  });

  const canMoveForwardFromCurrent = (() => {
    if (currentQuestion.isSkippable) return true;
    if (!currentAnswer || currentAnswer.skipped) return false;
    if (currentAnswer.type === "mcq")
      return Boolean(currentAnswer.selectedOption);
    if (currentAnswer.type === "multi_select")
      return currentAnswer.selectedOptions.length > 0;
    return false;
  })();

  const handleSkip = () => {
    if (!currentQuestion.isSkippable) return;
    if (currentQuestion.type === "mcq") {
      setQuestionAnswer(currentQuestion.q_id, {
        type: "mcq",
        selectedOption: "",
        skipped: true,
      });
    } else {
      setQuestionAnswer(currentQuestion.q_id, {
        type: "multi_select",
        selectedOptions: [],
        skipped: true,
      });
    }
    if (currentIndex === questions.length - 1) {
      setIsReviewStep(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (isReviewStep) return;
    if (!canMoveForwardFromCurrent) return;
    if (currentIndex === questions.length - 1) {
      setIsReviewStep(true);
      return;
    }
    setCurrentIndex((prev) => prev + 1);
  };

  const handleSubmit = async () => {
    const activeChatId = chatId || conversationId;
    if (!projectId || !activeChatId || !allRequiredAnswered) return;
    const responses = buildAllQuestionResponses(
      projectId,
      activeChatId,
      questions,
      questionAnswers as any,
    );
    markQuestionsSubmitted(questions.map((question) => question.q_id));
    await sendMessage({
      project_id: projectId,
      chat_id: activeChatId,
      responses,
    });
    setCollapsed(true);
    setIsReviewStep(false);
  };

  if (submitted && collapsed) {
    return (
      <button
        type="button"
        className="w-full rounded-2xl border border-[#DDE3EB] bg-white text-left overflow-hidden h-[120px]"
        onClick={() => setCollapsed(false)}
      >
        <div className="px-4 py-4 sm:px-5">
          <h3 className="text-md leading-none text-[#1F2937]">
            Review Questions
          </h3>
          <p className="mt-1 text-sm text-[#9CA3AF]">Selected responses</p>
        </div>
        <div className="px-4 pb-4 sm:px-5">
          <p className="text-xs text-[#C9CED6] blur-[0.3px] select-none">
            {firstQuestionLabel}
          </p>
        </div>
      </button>
    );
  }

  return (
    <div
      ref={containerRef}
      className="w-full rounded-2xl border border-[#DDE3EB] bg-white overflow-hidden max-w-full flex flex-col max-h-[450px]"
      onClick={() => {
        if (submitted) setCollapsed(true);
      }}
      role={submitted ? "button" : undefined}
      tabIndex={submitted ? 0 : -1}
      onKeyDown={(e) => {
        if (!submitted) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setCollapsed(true);
        }
      }}
    >
      <div className="border-b border-[#E1E6ED] px-4 py-4 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-[15px] leading-snug font-medium text-[#192028] flex-1">
            {submitted || isReviewStep
              ? "Clarifying Questions"
              : currentQuestion.label}
            {!submitted && !isReviewStep && !currentQuestion.isSkippable && (
              <span className="ml-1 text-[#DC2626]">*</span>
            )}
          </h3>
          {!submitted && !isReviewStep && questions.length > 1 && (
            <span className="shrink-0 text-sm font-medium leading-[125%] tracking-normal text-[var(--n0-text-secondary)]">
              {currentIndex + 1} / {questions?.length}
            </span>
          )}
        </div>
        {!submitted && !isReviewStep && (
          <p className="mt-1.5 text-xs text-[#7A8088]">
            {currentQuestion.type === "multi_select"
              ? "Select more than one"
              : "Select only one"}
          </p>
        )}
        {submitted && (
          <p className="mt-1.5 text-sm text-[#9CA3AF]">Selected responses</p>
        )}
        {!submitted && isReviewStep && (
          <p className="mt-1.5 text-sm text-[#9CA3AF]">
            Click on edit to change the answers.
          </p>
        )}
      </div>

      <div className="px-4 py-4 sm:px-5 overflow-y-auto">
        {isReviewStep || submitted ? (
          <div className="space-y-2">
            {questions?.map((question) => {
              const answer = questionAnswers[question.q_id];
              const answerLines =
                !answer || answer.skipped
                  ? ["Skipped"]
                  : answer.type === "mcq"
                    ? [answer.selectedOption]
                    : answer.type === "multi_select"
                      ? answer.selectedOptions.length > 0
                        ? answer.selectedOptions
                        : ["Skipped"]
                      : [""];
              return (
                <div key={question?.q_id} className="space-y-1">
                  <p className="text-[13px] font-semibold leading-7 text-[#192028] break-words">
                    {question?.label}
                  </p>
                  <ul className="list-disc pl-6 text-[12px] leading-7 text-[#192028] break-words">
                    {answerLines?.map((line, index) => (
                      <li
                        key={`${question?.q_id}_answer_${index}`}
                        className="break-words"
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : currentQuestion?.type === "mcq" ? (
          <SingleChoiceQuestion question={currentQuestion} />
        ) : (
          <MultiChoiceQuestion question={currentQuestion} />
        )}
      </div>

      {!submitted && (
        <div className="border-t border-[#E1E6ED] px-4 py-3 sm:px-5 flex items-center justify-between gap-3">
          {isReviewStep ? (
            <>
              <Button
                type="button"
                variant="secondary"
                className="rounded-full px-5 h-10 text-sm"
                size="sm"
                onClick={() => {
                  setCurrentIndex(0);
                  setIsReviewStep(false);
                }}
              >
                Edit
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                className="rounded-full px-5 h-10 text-sm"
                onClick={handleSubmit}
                disabled={
                  streamState !== "awaiting_question" || !allRequiredAnswered
                }
              >
                Next
              </Button>
            </>
          ) : (
            <>
              {questions?.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 w-8 rounded-full"
                  onClick={() =>
                    setCurrentIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={currentIndex === 0}
                  aria-label="Previous question"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                {currentQuestion?.isSkippable && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="rounded-full px-5 h-10 text-sm"
                    onClick={handleSkip}
                  >
                    Skip
                  </Button>
                )}
                <Button
                  type="button"
                  variant="primary"
                  className="rounded-full px-5 h-10 text-sm disabled:text-white"
                  onClick={handleNext}
                  size="sm"
                  disabled={!canMoveForwardFromCurrent}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
