// Question payload builder utility - formats answers according to LLM contract

import { QuestionType } from "@/components/Playground/sse-types";

export interface QuestionAnswer {
  type: "open_ended";
  answer: string;
  skipped: boolean;
}

export interface MCQAnswer {
  type: "mcq";
  selectedOption: string;
  skipped: boolean;
}

export interface MultiSelectAnswer {
  type: "multi_select";
  selectedOptions: string[];
  skipped: boolean;
}

export interface FormAnswer {
  type: "form";
  answers: Array<{ label: string; answer: string | string[] }>;
  skipped: boolean;
}

export type AnyQuestionAnswer =
  | QuestionAnswer
  | MCQAnswer
  | MultiSelectAnswer
  | FormAnswer;

export interface QuestionResponsePayload {
  project_id: string;
  chat_id: string;
  q_id: string;
  q_type: QuestionType;
  content: {
    label: string;
    answer?: string | null; // open_ended
    selectedOption?: string | null; // mcq
    selectedOptionId?: string | null; // mcq (backend contract-safe)
    selected_option_id?: string | null; // mcq snake_case fallback
    selectedOptions?: string[] | null; // multi_select / suggestion
    selectedOptionIds?: string[] | null; // multi_select / suggestion
    selected_option_ids?: string[] | null; // multi_select snake_case fallback
    answers?: Array<{ label: string; answer: string | string[] }> | null; // form
  };
  skipped: boolean;
}

/**
 * Builds response payload for a single question according to LLM contract
 */
export function buildQuestionResponse(
  projectId: string,
  chatId: string,
  qId: string,
  qType: QuestionType,
  label: string,
  answer: AnyQuestionAnswer,
  optionIdByLabel?: Record<string, string>
): QuestionResponsePayload {
  const basePayload: QuestionResponsePayload = {
    project_id: projectId,
    chat_id: chatId,
    q_id: qId,
    q_type: qType,
    content: {
      label,
    },
    skipped: answer.skipped,
  };

  switch (answer.type) {
    case "open_ended":
      basePayload.content.answer = answer.skipped ? null : answer.answer;
      break;
    case "mcq":
      if (answer.skipped) {
        basePayload.content.selectedOption = null;
        basePayload.content.selectedOptionId = null;
        basePayload.content.selected_option_id = null;
      } else {
        basePayload.content.selectedOption = answer.selectedOption;
        if (
          answer.selectedOption &&
          optionIdByLabel?.[answer.selectedOption]
        ) {
          const optionId = optionIdByLabel[answer.selectedOption];
          basePayload.content.selectedOptionId = optionId;
          basePayload.content.selected_option_id = optionId;
        }
      }
      break;
    case "multi_select":
      if (answer.skipped) {
        basePayload.content.selectedOptions = null;
        basePayload.content.selectedOptionIds = null;
        basePayload.content.selected_option_ids = null;
      } else {
        basePayload.content.selectedOptions = answer.selectedOptions;
        if (answer.selectedOptions.length > 0 && optionIdByLabel) {
          const selectedOptionIds = answer.selectedOptions
            .map((option) => optionIdByLabel[option])
            .filter((id): id is string => Boolean(id));
          if (selectedOptionIds.length > 0) {
            basePayload.content.selectedOptionIds = selectedOptionIds;
            basePayload.content.selected_option_ids = selectedOptionIds;
          }
        }
      }
      break;
    case "form":
      basePayload.content.answers = answer.skipped ? null : answer.answers;
      break;
  }

  return basePayload;
}

/**
 * Builds array of response payloads for all answered questions
 */
export function buildAllQuestionResponses(
  projectId: string,
  chatId: string,
  questions: Array<{
    q_id: string;
    backendQId?: string;
    type: QuestionType;
    label: string;
    optionIdByLabel?: Record<string, string>;
  }>,
  answers: Record<string, AnyQuestionAnswer>
): QuestionResponsePayload[] {
  return questions
    .filter((q) => answers[q.q_id]) // Only include questions that have answers
    .map((q) =>
      buildQuestionResponse(
        projectId,
        chatId,
        q.backendQId || q.q_id,
        q.type,
        q.label,
        answers[q.q_id],
        q.optionIdByLabel
      )
    );
}
