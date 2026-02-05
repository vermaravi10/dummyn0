// Question payload builder utility - formats answers according to LLM contract

import { QuestionType, QuestionContent } from "@/components/Playground/sse-types";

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
    answer?: string; // open_ended
    selectedOption?: string; // mcq
    selectedOptions?: string[]; // multi_select / suggestion
    answers?: Array<{ label: string; answer: string | string[] }>; // form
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
  answer: AnyQuestionAnswer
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
      basePayload.content.answer = answer.answer;
      break;
    case "mcq":
      basePayload.content.selectedOption = answer.selectedOption;
      break;
    case "multi_select":
      basePayload.content.selectedOptions = answer.selectedOptions;
      break;
    case "form":
      basePayload.content.answers = answer.answers;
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
    type: QuestionType;
    label: string;
  }>,
  answers: Record<string, AnyQuestionAnswer>
): QuestionResponsePayload[] {
  return questions
    .filter((q) => answers[q.q_id]) // Only include questions that have answers
    .map((q) =>
      buildQuestionResponse(
        projectId,
        chatId,
        q.q_id,
        q.type,
        q.label,
        answers[q.q_id]
      )
    );
}
