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
import { ChevronLeft, ChevronRight } from "lucide-react";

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
    <div className="space-y-3">
      <p className="text-[13px] leading-7 text-[#192028]">
        {question.label}
        {!question.isSkippable && (
          <span className="ml-1 text-[#DC2626]">*</span>
        )}
      </p>
      <div className="space-y-2.5">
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
                "w-full rounded-xl border px-3 py-3 text-left transition-colors",
                "flex items-center gap-3",
                selected
                  ? "border-[#1F2937] bg-[#F4F6F9]"
                  : "border-[#D8DDE6] bg-white hover:bg-[#F7F9FF]",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 h-5 w-5 rounded-full border-2 flex items-center justify-center",
                  selected ? "border-[#192028]" : "border-[#CDD3DA]",
                )}
              >
                {selected && (
                  <span className="h-2.5 w-2.5 rounded-full bg-[#192028]" />
                )}
              </span>
              <span className="flex-1">
                <span className="block text-[12px] leading-6 text-[#192028]">
                  {option}
                </span>
              </span>
            </button>
          );
        })}
      </div>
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
    <div className="space-y-3">
      <p className="text-[13px] leading-7 text-[#192028]">
        {question.label}
        {!question.isSkippable && (
          <span className="ml-1 text-[#DC2626]">*</span>
        )}
      </p>
      <div className="space-y-2.5">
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
                "w-full rounded-xl border px-3 py-3 text-left transition-colors",
                "flex items-center gap-3",
                selected
                  ? "border-[#1F2937] bg-[#F4F6F9]"
                  : "border-[#D8DDE6] bg-white hover:bg-[#F7F9FF]",
              )}
            >
              <span
                className={cn(
                  "mt-0.5 h-5 w-5 rounded border-2 flex items-center justify-center",
                  selected
                    ? "border-[#192028] bg-[#192028]"
                    : "border-[#CDD3DA]",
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
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </span>
              <span className="flex-1">
                <span className="block text-[12px] leading-6 text-[#192028]">
                  {option}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function QuestionCarouselCard({ questions }: QuestionCarouselCardProps) {
  const {
    projectId,
    chatId,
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
      return;
    }
    setQuestionAnswer(currentQuestion.q_id, {
      type: "multi_select",
      selectedOptions: [],
      skipped: true,
    });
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
    if (!projectId || !chatId || !allRequiredAnswered) return;
    const responses = buildAllQuestionResponses(
      projectId,
      chatId,
      questions,
      questionAnswers as any,
    );
    markQuestionsSubmitted(questions.map((question) => question.q_id));
    await sendMessage({
      project_id: projectId,
      chat_id: chatId,
      responses,
    });
    setCollapsed(true);
    setIsReviewStep(false);
  };

  if (submitted && collapsed) {
    return (
      <button
        type="button"
        className="w-full rounded-2xl border border-[#DDE3EB] bg-[#F3F5F8] text-left overflow-hidden h-[120px]"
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
      className="w-full rounded-2xl border border-[#DDE3EB] bg-[#F3F5F8] overflow-hidden max-w-full flex flex-col max-h-[450px]"
      onClick={() => {
        if (submitted) setCollapsed(true);
      }}
      role={submitted ? "button" : undefined}
      tabIndex={submitted ? 0 : undefined}
      onKeyDown={(e) => {
        if (!submitted) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setCollapsed(true);
        }
      }}
    >
      <div className="border-b border-[#E1E6ED] px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between">
          <h3 className="text-md leading-none text-[#192028]">
            Clarifying Questions
          </h3>
          {!submitted && !isReviewStep && (
            <span className="text-md leading-none text-[#6A6E72]">
              {currentIndex + 1} / {questions.length}
            </span>
          )}
        </div>
        {!submitted && !isReviewStep && (
          <p className="mt-1.5 text-xs text-[#7A8088]">
            {currentQuestion.type === "multi_select"
              ? "Select Multiple Answer"
              : "Select One Answer"}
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
                <div key={question.q_id} className="space-y-1">
                  <p className="text-[13px] font-semibold leading-7 text-[#192028] break-words">
                    {question?.label}
                  </p>
                  <ul className="list-disc pl-6 text-[12px] leading-7 text-[#192028] break-words">
                    {answerLines.map((line, index) => (
                      <li
                        key={`${question.q_id}_answer_${index}`}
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
        ) : currentQuestion.type === "mcq" ? (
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
                variant="outline"
                className="rounded-full px-5 h-10 text-sm"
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
                className="rounded-full px-5 h-10 text-sm"
                onClick={handleSubmit}
                disabled={
                  streamState !== "awaiting_question" || !allRequiredAnswered
                }
              >
                Submit
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 w-8 rounded-full"
                  onClick={() =>
                    setCurrentIndex((prev) => Math.max(0, prev - 1))
                  }
                  disabled={currentIndex === 0}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {/* <Button
                  type="button"
                  variant="ghost"
                  className="h-8 w-8 rounded-full"
                  onClick={handleNext}
                  disabled={!canMoveForwardFromCurrent}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button> */}
              </div>

              {currentQuestion.isSkippable ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8 px-2 text-sm"
                  onClick={handleSkip}
                >
                  Skip
                </Button>
              ) : (
                <span />
              )}

              <Button
                type="button"
                variant="primary"
                className="rounded-full px-5 h-10 text-sm disabled:text-white"
                onClick={handleNext}
                disabled={!canMoveForwardFromCurrent}
              >
                Next
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
