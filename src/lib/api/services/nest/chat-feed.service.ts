import type {
  ChatMessageEvent,
  MessageEventType,
  MessageRole,
} from "@/components/Playground/types";
import { ApiError } from "@/lib/api/client";
import type { HttpClient } from "@/lib/api/client/http-client";
import type {
  ChatFeedItem,
  ChatFeedMessage,
  ChatFeedQuestion,
  ChatFeedQuestionOption,
  ChatFeedQuestionType,
  ChatFeedTimelineEvent,
  ChatFeedTimelineGroup,
} from "@/lib/api/chat-feed";
import { NEST_ENDPOINTS } from "@/lib/api/endpoints/endpoints";
import {
  requireAuthorizationHeaders,
  requireNonEmptyString,
  unwrapData,
} from "@/lib/api/services/nest/common";

const MESSAGE_EVENT_TYPES = new Set<MessageEventType>([
  "thinking",
  "text",
  "code",
  "file_create",
  "file_update",
  "preview_ready",
  "error",
  "complete",
]);

const normalizeRole = (value: unknown): MessageRole => {
  if (value === "user" || value === "assistant" || value === "system") {
    return value;
  }
  return "assistant";
};

const normalizeTimestamp = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = new Date(value).getTime();
    if (Number.isFinite(parsed)) return parsed;
  }
  return Date.now();
};

const normalizeEventType = (value: unknown): MessageEventType =>
  typeof value === "string" && MESSAGE_EVENT_TYPES.has(value as MessageEventType)
    ? (value as MessageEventType)
    : "text";

const extractDiffPath = (fileName: string, diffPreview: string[]) => {
  const marker =
    diffPreview.find((line) => line.startsWith("+++ ")) ||
    diffPreview.find((line) => line.startsWith("--- "));
  if (!marker) return fileName;

  const rawPath = marker
    .replace(/^\+\+\+\s+/, "")
    .replace(/^---\s+/, "")
    .trim();
  if (!rawPath || rawPath === "/dev/null") return fileName;

  return rawPath.replace(/^a\//, "").replace(/^b\//, "");
};

const extractNewContent = (diffPreview: string[]) =>
  diffPreview
    .filter((line) => {
      if (line.startsWith("+++")) return false;
      if (line.startsWith("---")) return false;
      if (line.startsWith("@@")) return false;
      return line.startsWith("+") || line.startsWith(" ");
    })
    .map((line) => line.slice(1))
    .join("\n");

const normalizeOptionalString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

const normalizeOptionalNumber = (value: unknown): number | undefined => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
};

const readNestedString = (
  row: Record<string, unknown>,
  key: string,
): string | undefined => {
  const value = row[key];
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const nested = value as Record<string, unknown>;
    return normalizeOptionalString(nested.content) ??
      normalizeOptionalString(nested.code) ??
      normalizeOptionalString(nested.value);
  }
  return undefined;
};

const countLines = (content: string): number =>
  content.length === 0 ? 0 : content.split(/\r\n|\r|\n/).length;

const normalizeEvent = (
  value: unknown,
  fallbackContent: string,
  fallbackTimestamp: number,
): ChatMessageEvent => {
  const row = (value ?? {}) as Record<string, unknown>;
  return {
    type: normalizeEventType(row.type ?? row.event_type),
    content:
      typeof row.content === "string"
        ? row.content
        : typeof row.message === "string"
          ? row.message
          : fallbackContent,
    timestamp: normalizeTimestamp(row.timestamp ?? row.created_at) || fallbackTimestamp,
    metadata:
      row.metadata && typeof row.metadata === "object"
        ? (row.metadata as Record<string, unknown>)
        : undefined,
  };
};

const normalizeQuestionType = (value: unknown): ChatFeedQuestionType => {
  if (
    value === "single_select" ||
    value === "multi_select" ||
    value === "free_text" ||
    value === "form"
  ) {
    return value;
  }
  if (value === "mcq" || value === "multiple_choice") return "single_select";
  if (value === "open_ended") return "free_text";
  return "free_text";
};

const normalizeQuestionOption = (value: unknown): ChatFeedQuestionOption => {
  if (typeof value === "string") {
    return { label: value };
  }
  const row = (value ?? {}) as Record<string, unknown>;
  return {
    label: String(row.label ?? row.text ?? row.value ?? ""),
    optionId:
      typeof row.option_id === "string"
        ? row.option_id
        : typeof row.optionId === "string"
          ? row.optionId
          : typeof row.id === "string"
            ? row.id
            : undefined,
    description:
      typeof row.description === "string" || row.description === null
        ? row.description
        : undefined,
  };
};

const normalizeQuestion = (
  value: unknown,
  index: number,
): ChatFeedQuestion => {
  const row = (value ?? {}) as Record<string, unknown>;
  const content =
    row.content && typeof row.content === "object"
      ? (row.content as Record<string, unknown>)
      : {};
  const rawOptions = Array.isArray(row.options)
    ? row.options
    : Array.isArray(content.options)
      ? content.options
      : [];

  return {
    questionId: String(
      row.q_id ??
        row.question_id ??
        row.questionId ??
        row.id ??
        `feed_question_${index + 1}`,
    ),
    questionType: normalizeQuestionType(
      row.question_type ?? row.questionType ?? row.type,
    ),
    question: String(row.question ?? row.label ?? ""),
    required:
      typeof row.required === "boolean"
        ? row.required
        : typeof row.isSkippable === "boolean"
          ? !row.isSkippable
          : false,
    options: rawOptions
      .map(normalizeQuestionOption)
      .filter((option) => option.label.trim().length > 0),
    answer:
      typeof row.answer === "string" || row.answer === null
        ? row.answer
        : undefined,
    selectedOptions: Array.isArray(row.selected_options)
      ? row.selected_options.filter(
          (option): option is string => typeof option === "string",
        )
      : Array.isArray(row.selectedOptions)
        ? row.selectedOptions.filter(
            (option): option is string => typeof option === "string",
          )
        : undefined,
    selectedOptionIds: Array.isArray(row.selected_option_ids)
      ? row.selected_option_ids.filter(
          (option): option is string => typeof option === "string",
        )
      : Array.isArray(row.selectedOptionIds)
        ? row.selectedOptionIds.filter(
            (option): option is string => typeof option === "string",
          )
        : undefined,
    status: typeof row.status === "string" ? row.status : undefined,
  };
};

const normalizeFeedMessage = (value: unknown, index: number): ChatFeedMessage => {
  const row = (value ?? {}) as Record<string, unknown>;
  const timestamp = normalizeTimestamp(
    row.timestamp ?? row.created_at ?? row.createdAt ?? row.updated_at,
  );
  const content =
    typeof row.content === "string"
      ? row.content
      : typeof row.message === "string"
        ? row.message
        : typeof row.text === "string"
          ? row.text
          : "";
  const rawEvents = Array.isArray(row.events)
    ? row.events
    : Array.isArray(row.message_events)
      ? row.message_events
      : [];
  const events =
    rawEvents.length > 0
      ? rawEvents.map((event) => normalizeEvent(event, content, timestamp))
      : [
          {
            type: "text" as const,
            content,
            timestamp,
          },
        ];
  const questions = Array.isArray(row.questions)
    ? row.questions.map(normalizeQuestion)
    : undefined;

  return {
    itemType: "chat_message",
    id: String(row.id ?? row.message_id ?? `chat_feed_${timestamp}_${index}`),
    role: normalizeRole(row.role ?? row.sender ?? row.author),
    content,
    events,
    timestamp,
    questions,
  };
};

const normalizeTimelineEvent = (
  value: unknown,
  index: number,
): ChatFeedTimelineEvent => {
  const row = (value ?? {}) as Record<string, unknown>;
  const diffPreview = Array.isArray(row.diffPreview)
    ? row.diffPreview.filter((line): line is string => typeof line === "string")
    : Array.isArray(row.diff_preview)
      ? row.diff_preview.filter((line): line is string => typeof line === "string")
      : [];
  const fallbackFileName =
    typeof row.fileName === "string"
      ? row.fileName
      : typeof row.file_name === "string"
        ? row.file_name
        : `file-${index + 1}`;
  const content =
    readNestedString(row, "buildPreview") ??
    readNestedString(row, "build_preview") ??
    normalizeOptionalString(row.content) ??
    normalizeOptionalString(row.newContent) ??
    normalizeOptionalString(row.new_content) ??
    extractNewContent(diffPreview);
  const oldContent =
    normalizeOptionalString(row.oldContent) ??
    normalizeOptionalString(row.old_content);
  const lineCount =
    normalizeOptionalNumber(row.lineCount) ??
    normalizeOptionalNumber(row.line_count) ??
    normalizeOptionalNumber(row.total_line) ??
    normalizeOptionalNumber(row.totalLine) ??
    countLines(content);

  return {
    title:
      typeof row.title === "string" && row.title.trim()
        ? row.title
        : "Edited",
    fileName: extractDiffPath(fallbackFileName, diffPreview),
    diffPreview,
    content,
    oldContent,
    lineCount,
  };
};

const normalizeTimelineGroup = (
  value: unknown,
  index: number,
): ChatFeedTimelineGroup => {
  const row = (value ?? {}) as Record<string, unknown>;
  const timestamp = normalizeTimestamp(
    row.timestamp ?? row.created_at ?? row.createdAt ?? row.updated_at,
  );
  const rawEvents = Array.isArray(row.events) ? row.events : [];

  return {
    itemType: "timeline_group",
    id: String(row.id ?? `chat_timeline_${timestamp}_${index}`),
    timestamp,
    groupType:
      typeof row.groupType === "string"
        ? row.groupType
        : typeof row.group_type === "string"
          ? row.group_type
          : "edit_session",
    title: typeof row.title === "string" ? row.title : "Edits Made",
    summary: typeof row.summary === "string" ? row.summary : "",
    status: typeof row.status === "string" ? row.status : "completed",
    durationMs:
      typeof row.durationMs === "number"
        ? row.durationMs
        : typeof row.duration_ms === "number"
          ? row.duration_ms
          : undefined,
    events: rawEvents.map(normalizeTimelineEvent),
  };
};

const normalizeFeedItem = (value: unknown, index: number): ChatFeedItem => {
  const row = (value ?? {}) as Record<string, unknown>;
  if (row.itemType === "timeline_group" || row.item_type === "timeline_group") {
    return normalizeTimelineGroup(value, index);
  }
  return normalizeFeedMessage(value, index);
};

const unwrapFeedList = (value: unknown): unknown[] => {
  const unwrapped = unwrapData(value as { data?: unknown });
  if (Array.isArray(unwrapped)) return unwrapped;

  const record = (unwrapped ?? {}) as Record<string, unknown>;
  const candidates = [
    record.messages,
    record.feed,
    record.items,
    record.data,
    record.results,
  ];
  const list = candidates.find(Array.isArray);
  if (Array.isArray(list)) return list;

  throw new ApiError(500, "Invalid chat feed response", {
    code: "invalid_contract",
    payload: value,
  });
};

export const createNestChatFeedService = (http: HttpClient) => ({
  async getChatFeed(chatId: string): Promise<ChatFeedItem[]> {
    const id = requireNonEmptyString(chatId, "chatId is required");
    const payload = await http.get<unknown>(NEST_ENDPOINTS.ai.chatFeed(id), {
      headers: requireAuthorizationHeaders(),
      query: { _t: Date.now() },
    });
    return unwrapFeedList(payload)
      .map(normalizeFeedItem)
      .sort((a, b) => a.timestamp - b.timestamp);
  },
});
