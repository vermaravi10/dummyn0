"use client";

import { Button } from "@/components/ui/button";
import { usePlaygroundStore } from "@/stores/playground-store";
import { X } from "lucide-react";
import {
  QuestionType,
  QuestionContent,
  MCQQuestionContent,
  MultiSelectQuestionContent,
  FormQuestionContent,
} from "@/components/Playground/sse-types";
import { cn } from "@/lib/utils";

interface QuestionProps {
  q_id: string;
  type: QuestionType;
  label: string;
  isSkippable: boolean;
  content: QuestionContent;
  eventType: "chat.question" | "chat.suggestion";
  isSubmitted?: boolean;
}

// Open-ended question component
function OpenEndedQuestion({
  q_id,
  label,
  isSkippable,
  isSubmitted,
}: {
  q_id: string;
  label: string;
  isSkippable: boolean;
  isSubmitted?: boolean;
}) {
  const { setQuestionAnswer, questionAnswers } = usePlaygroundStore();
  const currentAnswer = questionAnswers[q_id] as
    | { type: "open_ended"; answer: string; skipped: boolean }
    | undefined;

  const handleSkip = () => {
    if (isSkippable) {
      setQuestionAnswer(q_id, {
        type: "open_ended",
        answer: "",
        skipped: true,
      });
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[#192028]">{label}</label>

      {currentAnswer?.skipped ? (
        <div className="text-xs text-[#6A6E72]">Skipped</div>
      ) : isSubmitted ? (
        <div className="text-sm text-[#192028] whitespace-pre-wrap">
          {currentAnswer?.answer || ""}
        </div>
      ) : (
        <input
          type="text"
          value={currentAnswer?.answer || ""}
          onChange={(e) =>
            setQuestionAnswer(q_id, {
              type: "open_ended",
              answer: e.target.value,
              skipped: false,
            })
          }
          placeholder="Type your answer..."
          className="w-full px-3 py-2 border border-[#E3ECF5] rounded-md text-sm text-[#192028] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#D4E4FF]"
        />
      )}

      {isSkippable && !isSubmitted && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          className="text-xs text-[#6A6E72] hover:text-[#192028]"
        >
          Skip
        </Button>
      )}
    </div>
  );
}

// MCQ (single select) question component
function MCQQuestion({
  q_id,
  label,
  isSkippable,
  content,
  isSubmitted,
}: {
  q_id: string;
  label: string;
  isSkippable: boolean;
  content: MCQQuestionContent;
  isSubmitted?: boolean;
}) {
  const { setQuestionAnswer, questionAnswers } = usePlaygroundStore();
  const options = Array.isArray(content?.options) ? content.options : [];
  const currentAnswer = questionAnswers[q_id] as
    | { type: "mcq"; selectedOption: string; skipped: boolean }
    | undefined;

  const handleSelect = (option: string) => {
    // Allow unselecting by clicking the selected option again
    if (currentAnswer?.selectedOption === option && !currentAnswer?.skipped) {
      setQuestionAnswer(q_id, {
        type: "mcq",
        selectedOption: "",
        skipped: false,
      });
    } else {
      setQuestionAnswer(q_id, {
        type: "mcq",
        selectedOption: option,
        skipped: false,
      });
    }
  };

  const handleSkip = () => {
    if (isSkippable) {
      setQuestionAnswer(q_id, {
        type: "mcq",
        selectedOption: "",
        skipped: true,
      });
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[#192028]">{label}</label>
      {isSubmitted ? (
        <div className="text-sm text-[#192028]">
          {currentAnswer?.skipped
            ? "Skipped"
            : currentAnswer?.selectedOption || ""}
        </div>
      ) : (
        <div className="space-y-2 max-h-[132px] overflow-y-auto pr-1">
          {options.map((option, index) => (
            <button
              key={index}
              onClick={() => handleSelect(option)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-md border transition-colors flex items-center gap-2",
                currentAnswer?.selectedOption === option && !currentAnswer?.skipped
                  ? "bg-[#D4E4FF] border-[#D4E4FF] text-[#192028]"
                  : "bg-white border-[#E3ECF5] text-[#192028] hover:bg-[#F4F6F9]"
              )}
            >
              <div
                className={cn(
                  "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                  currentAnswer?.selectedOption === option && !currentAnswer?.skipped
                    ? "border-[#192028]"
                    : "border-[#9CA3AF]"
                )}
              >
                {currentAnswer?.selectedOption === option &&
                  !currentAnswer?.skipped && (
                    <div className="w-2 h-2 rounded-full bg-[#192028]" />
                  )}
              </div>
              <span className="text-sm">{option}</span>
            </button>
          ))}
        </div>
      )}
      {isSkippable && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          disabled={isSubmitted}
          className="text-xs text-[#6A6E72] hover:text-[#192028]"
        >
          Skip
        </Button>
      )}
    </div>
  );
}

// Multi-select question component
function MultiSelectQuestion({
  q_id,
  label,
  isSkippable,
  content,
  isSubmitted,
}: {
  q_id: string;
  label: string;
  isSkippable: boolean;
  content: MultiSelectQuestionContent;
  isSubmitted?: boolean;
}) {
  const { setQuestionAnswer, questionAnswers } = usePlaygroundStore();
  const options = Array.isArray(content?.options) ? content.options : [];
  const currentAnswer = questionAnswers[q_id] as
    | { type: "multi_select"; selectedOptions: string[]; skipped: boolean }
    | undefined;

  const selectedOptions = currentAnswer?.selectedOptions || [];

  const handleToggle = (option: string) => {
    const newSelected = selectedOptions.includes(option)
      ? selectedOptions.filter((o) => o !== option)
      : [...selectedOptions, option];

    setQuestionAnswer(q_id, {
      type: "multi_select",
      selectedOptions: newSelected,
      skipped: false,
    });
  };

  const handleSkip = () => {
    if (isSkippable) {
      setQuestionAnswer(q_id, {
        type: "multi_select",
        selectedOptions: [],
        skipped: true,
      });
    }
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-[#192028]">{label}</label>

      {isSubmitted ? (
        <div className="text-sm text-[#192028]">
          {currentAnswer?.skipped
            ? "Skipped"
            : (currentAnswer?.selectedOptions || []).join(", ")}
        </div>
      ) : (
        <div className="space-y-2 max-h-[132px] overflow-y-auto pr-1">
          {options.map((option, index) => (
            <button
              key={index}
              onClick={() => handleToggle(option)}
              className={cn(
                "w-full text-left px-3 py-2 rounded-md border transition-colors flex items-center gap-2",
                selectedOptions.includes(option) && !currentAnswer?.skipped
                  ? "bg-[#D4E4FF] border-[#D4E4FF] text-[#192028]"
                  : "bg-white border-[#E3ECF5] text-[#192028] hover:bg-[#F4F6F9]"
              )}
            >
              <div
                className={cn(
                  "w-4 h-4 rounded border-2 flex items-center justify-center",
                  selectedOptions.includes(option) && !currentAnswer?.skipped
                    ? "border-[#192028] bg-[#192028]"
                    : "border-[#9CA3AF]"
                )}
              >
                {selectedOptions.includes(option) && !currentAnswer?.skipped && (
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                )}
              </div>
              <span className="text-sm">{option}</span>
            </button>
          ))}
        </div>
      )}
      {isSkippable && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          disabled={isSubmitted}
          className="text-xs text-[#6A6E72] hover:text-[#192028]"
        >
          Skip
        </Button>
      )}
    </div>
  );
}

// Form question component
function FormQuestion({
  q_id,
  label,
  isSkippable,
  content,
  isSubmitted,
}: {
  q_id: string;
  label: string;
  isSkippable: boolean;
  content: FormQuestionContent;
  isSubmitted?: boolean;
}) {
  const { setQuestionAnswer, questionAnswers } = usePlaygroundStore();
  const fields = Array.isArray(content?.fields) ? content.fields : [];
  const currentAnswer = questionAnswers[q_id] as
    | {
        type: "form";
        answers: Array<{ label: string; answer: string | string[] }>;
        skipped: boolean;
      }
    | undefined;

  const answers = currentAnswer?.answers || fields.map((f) => ({
    label: f.label,
    answer: f.field_type === "select" ? ([] as string[]) : "",
  }));

  const handleFieldChange = (fieldIndex: number, value: string | string[]) => {
    const newAnswers = [...answers];
    newAnswers[fieldIndex] = {
      label: fields[fieldIndex].label,
      answer: value,
    };

    setQuestionAnswer(q_id, {
      type: "form",
      answers: newAnswers,
      skipped: false,
    });
  };

  const handleSkip = () => {
    if (isSkippable) {
      setQuestionAnswer(q_id, {
        type: "form",
        answers: [],
        skipped: true,
      });
    }
  };

  return (
    <div className="space-y-4">
      <label className="text-sm font-medium text-[#192028]">{label}</label>
      {isSubmitted ? (
        <div className="space-y-2">
          {(currentAnswer?.answers || []).map((a, idx) => (
            <div key={idx} className="text-sm text-[#192028]">
              <span className="text-xs font-medium text-[#6A6E72]">
                {a.label}:{" "}
              </span>
              <span>
                {Array.isArray(a.answer) ? a.answer.join(", ") : a.answer}
              </span>
            </div>
          ))}
          {currentAnswer?.skipped && (
            <div className="text-xs text-[#6A6E72]">Skipped</div>
          )}
        </div>
      ) : (
        <div className="space-y-3 max-h-[164px] overflow-y-auto pr-1">
          {fields.map((field, index) => (
            <div key={index} className="space-y-2">
              <label className="text-xs font-medium text-[#6A6E72]">
                {field.label}
              </label>
              {field.field_type === "input" ? (
                <input
                  type="text"
                  value={(answers[index]?.answer as string) || ""}
                  onChange={(e) => handleFieldChange(index, e.target.value)}
                  placeholder={`Enter ${field.label.toLowerCase()}...`}
                  className="w-full px-3 py-2 border border-[#E3ECF5] rounded-md text-sm text-[#192028] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#D4E4FF]"
                />
              ) : (
                <div className="space-y-2">
                  {field.options?.map((option, optIndex) => {
                    const fieldAnswers =
                      (answers[index]?.answer as string[]) || [];
                    return (
                      <button
                        key={optIndex}
                        onClick={() => {
                          const newFieldAnswers = fieldAnswers.includes(option)
                            ? fieldAnswers.filter((o) => o !== option)
                            : [...fieldAnswers, option];
                          handleFieldChange(index, newFieldAnswers);
                        }}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-md border transition-colors flex items-center gap-2",
                          fieldAnswers.includes(option)
                            ? "bg-[#D4E4FF] border-[#D4E4FF] text-[#192028]"
                            : "bg-white border-[#E3ECF5] text-[#192028] hover:bg-[#F4F6F9]"
                        )}
                      >
                        <div
                          className={cn(
                            "w-4 h-4 rounded border-2 flex items-center justify-center",
                            fieldAnswers.includes(option)
                              ? "border-[#192028] bg-[#192028]"
                              : "border-[#9CA3AF]"
                          )}
                        >
                          {fieldAnswers.includes(option) && (
                            <svg
                              className="w-3 h-3 text-white"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                          )}
                        </div>
                        <span className="text-sm">{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {isSkippable && (
        <Button
          variant="ghost"
          size="sm"
          onClick={handleSkip}
          disabled={isSubmitted}
          className="text-xs text-[#6A6E72] hover:text-[#192028]"
        >
          Skip
        </Button>
      )}
    </div>
  );
}

function QuestionCardHeader({
  label,
  isSkippable,
  onSkip,
  isSubmitted,
  eventType,
  required,
}: {
  label: string;
  isSkippable: boolean;
  onSkip?: () => void;
  isSubmitted?: boolean;
  eventType: "chat.question" | "chat.suggestion";
  required: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 mb-1">
          {eventType === "chat.suggestion" && (
            <span className="text-[10px] px-2 py-0.5 bg-[#F4F6F9] text-[#6A6E72] rounded">
              Suggestion
            </span>
          )}
          {required && (
            <span className="text-[10px] px-2 py-0.5 bg-[#FEE2E2] text-[#DC2626] rounded">
              Required
            </span>
          )}
        </div>
        
        
      </div>

      {isSkippable && !isSubmitted && (
        <button
          type="button"
          onClick={onSkip}
          className="flex-shrink-0 w-7 h-7 rounded-full hover:bg-[#F4F6F9] flex items-center justify-center text-[#6A6E72]"
          aria-label="Skip question"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

// Main question component that routes to appropriate sub-component
export function QuestionComponent({
  q_id,
  type,
  label,
  isSkippable,
  content,
  eventType,
  isSubmitted = false,
}: QuestionProps) {
  const { setQuestionAnswer } = usePlaygroundStore();
  const required = !isSkippable;

  const onSkip = () => {
    // Mark skipped; keep whatever structure needed
    if (type === "open_ended") {
      setQuestionAnswer(q_id, { type: "open_ended", answer: "", skipped: true });
    } else if (type === "mcq") {
      setQuestionAnswer(q_id, {
        type: "mcq",
        selectedOption: "",
        skipped: true,
      });
    } else if (type === "multi_select") {
      setQuestionAnswer(q_id, {
        type: "multi_select",
        selectedOptions: [],
        skipped: true,
      });
    } else if (type === "form") {
      setQuestionAnswer(q_id, { type: "form", answers: [], skipped: true });
    }
  };

  return (
    <div className="bg-white border border-[#E3ECF5] rounded-xl p-4 space-y-3 w-[320px] flex-shrink-0">
      <QuestionCardHeader
        label={label}
        isSkippable={isSkippable}
        onSkip={onSkip}
        isSubmitted={isSubmitted}
        eventType={eventType}
        required={required}
      />
       

      {type === "open_ended" && (
        <OpenEndedQuestion
          q_id={q_id}
          label={label}
          isSkippable={isSkippable}
          isSubmitted={isSubmitted}
        />
      )}

      {type === "mcq" && (
        <MCQQuestion
          q_id={q_id}
          label={label}
          isSkippable={isSkippable}
          content={content as MCQQuestionContent}
          isSubmitted={isSubmitted}
        />
      )}

      {(type === "multi_select" || eventType === "chat.suggestion") && (
        <MultiSelectQuestion
          q_id={q_id}
          label={label}
          isSkippable={isSkippable}
          content={content as MultiSelectQuestionContent}
          isSubmitted={isSubmitted}
        />
      )}

      {type === "form" && (
        <FormQuestion
          q_id={q_id}
          label={label}
          isSkippable={isSkippable}
          content={content as FormQuestionContent}
          isSubmitted={isSubmitted}
        />
      )}
    </div>
  );
}

export function QuestionsGroup({
  questions,
}: {
  questions: Array<{
    q_id: string;
    type: QuestionType;
    label: string;
    isSkippable: boolean;
    content: QuestionContent;
    eventType: "chat.question" | "chat.suggestion";
  }>;
}) {
  const { submittedQuestionIds } = usePlaygroundStore();

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex gap-4 py-2">
        {questions.map((q) => (
          <QuestionComponent
            key={q.q_id}
            q_id={q.q_id}
            type={q.type}
            label={q.label}
            isSkippable={q.isSkippable}
            content={q.content}
            eventType={q.eventType}
            isSubmitted={!!submittedQuestionIds[q.q_id]}
          />
        ))}
      </div>
    </div>
  );
}
