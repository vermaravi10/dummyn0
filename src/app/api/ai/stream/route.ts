import { NextRequest, NextResponse } from "next/server";
import type { PromptHistoryStorage } from "@/lib/api/prompts-history-types";
import type { ChatMessage } from "@/components/Playground/types";
import type { ProgressStep } from "@/components/Playground/sse-types";
import type { SuggestionEntry } from "@/stores/playground-store";
import {
  callAiStream,
  getProjectChatId,
  persistPromptHistory,
  type AiEnvelope,
} from "@/lib/server/ai-orchestrator";

export const runtime = "nodejs";

const parseSseMessage = (message: string): AiEnvelope | null => {
  const lines = message.split("\n");
  let eventType: string | null = null;
 const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("event:")) {
      eventType = line.slice("event:".length).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice("data:".length).trim());
    }
  }
  if (dataLines.length === 0) {
    return null;
  }
  const data = dataLines.join("\n");
  try {
    const parsed = JSON.parse(data) as AiEnvelope;
    if (eventType && !parsed.event_type) {
      parsed.event_type = eventType;
    }
    return parsed;
  } catch {
    return null;
  }
};

const toIsoTimestamp = (value?: string) => {
  if (value) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return new Date().toISOString();
};

type BuilderChatTimelineItem =
  | {
      type: "message";
      id: string;
      timestamp: number;
      message: ChatMessage;
    }
  | {
      type: "progress";
      id: string;
      timestamp: number;
      steps: ProgressStep[];
      mode: "inline" | "modal";
    }
  | {
      type: "editTimeline";
      id: string;
      timestamp: number;
      entries: Array<{
        id: string;
        type: "read" | "start" | "end" | "security_check";
        path: string;
        timestamp: number;
        duration_ms?: number;
        status?: "passed" | "failed";
        content?: string;
      }>;
    }
  | {
      type: "suggestion";
      id: string;
      timestamp: number;
      suggestion: SuggestionEntry;
    }
  | {
      type: "error";
      id: string;
      timestamp: number;
      message: string;
      details?: string;
      scope: string;
    };

type BuilderSnapshot = {
  chat: BuilderChatTimelineItem[] | null;
  code: Array<{ path: string; content: string }> | null;
  preview: Array<{ url: string }> | null;
  metadata: {
    project_id: string;
    chat_id: string;
    input_prompt: string;
  };
};

const createSnapshotBuilder = (prompt: string, timestamp?: string) => {
  const createdAt = toIsoTimestamp(timestamp);
  const chatItems: BuilderChatTimelineItem[] = [];

  const filesystem = new Map<string, { path: string; content: string }>();
  let previewUrl: string | null = null;
  let progressMode: "modal" | "inline" | null = null;
  let progressSteps: Array<{
    id: string;
    label: string;
    status: "pending" | "in_progress" | "completed" | "failed";
  }> = [];
  const editEntries: Array<{
    id: string;
    type: "read" | "start" | "end" | "security_check";
    path: string;
    timestamp: number;
    duration_ms?: number;
    status?: "passed" | "failed";
    content?: string;
  }> = [];

  let assistantMessageId: string | null = null;
  let assistantEvents: Array<{
    type: "thinking" | "text" | "code" | "file_create" | "file_update" | "preview_ready" | "error" | "complete";
    content: string;
    timestamp: number;
    metadata?: Record<string, unknown>;
  }> = [];
  let assistantContent = "";
  let hasUpdates = false;

  const pushAssistantMessage = (timestamp?: string) => {
    if (!assistantMessageId || assistantContent.length === 0) {
      return;
    }
    chatItems.push({
      type: "message",
      id: assistantMessageId,
      timestamp: new Date(toIsoTimestamp(timestamp)).getTime(),
      message: {
        id: assistantMessageId,
        role: "assistant",
        content: assistantContent,
        events: assistantEvents.length > 0 ? assistantEvents : [],
        timestamp: new Date(toIsoTimestamp(timestamp)).getTime(),
        isStreaming: false,
      },
    });
    assistantMessageId = null;
    assistantEvents = [];
    assistantContent = "";
  };

  const handleEvent = (envelope: AiEnvelope) => {
    const eventType = envelope.event_type ?? "";
    const payload = (envelope.payload as Record<string, unknown>) ?? {};
    const eventTimestamp = toIsoTimestamp(envelope.timestamp);

    switch (eventType) {
      case "chat.message": {
        const chunk = String(payload.content ?? "");
        hasUpdates = true;
        if (!assistantMessageId) {
          assistantMessageId = `msg_assistant_${Date.now()}`;
        }
        assistantContent += chunk;
        assistantEvents.push({
          type: "text",
          content: chunk,
          timestamp: new Date(eventTimestamp).getTime(),
        });
        break;
      }
      case "thinking.start":
        assistantEvents.push({
          type: "thinking",
          content: "start",
          timestamp: Date.now(),
        });
        break;
      case "thinking.end":
        assistantEvents.push({
          type: "thinking",
          content: "end",
          timestamp: Date.now(),
        });
        break;
      case "progress.init": {
        hasUpdates = true;
        const mode = payload.mode as "modal" | "inline";
        progressMode = mode;
        const steps = Array.isArray(payload.steps) ? payload.steps : [];
        progressSteps = steps.map((step) => ({
          id: String(step.id),
          label: String(step.label),
          status: step.status as
            | "pending"
            | "in_progress"
            | "completed"
            | "failed",
        }));
        break;
      }
      case "progress.update": {
        hasUpdates = true;
        const stepId = String(payload.step_id ?? "");
        const status = payload.status as
          | "pending"
          | "in_progress"
          | "completed"
          | "failed";
        progressSteps = progressSteps.map((step) =>
          step.id === stepId ? { ...step, status } : step
        );
        break;
      }
      case "progress.transition": {
        hasUpdates = true;
        const mode = payload.mode as "modal" | "inline";
        if (mode) progressMode = mode;
        break;
      }
      case "fs.write": {
        const path = String(payload.path ?? "");
        const content = String(payload.content ?? "");
        if (path) {
          hasUpdates = true;
          filesystem.set(path, { path, content });
        }
        assistantEvents.push({
          type: "file_update",
          content: path,
          timestamp: Date.now(),
        });
        break;
      }
      case "fs.delete": {
        const path = String(payload.path ?? "");
        if (path) {
          hasUpdates = true;
          filesystem.delete(path);
        }
        break;
      }
      case "edit.read":
      case "edit.start":
      case "edit.end":
      case "edit.security_check": {
        const path = String(payload.path ?? "");
        if (!path) break;
        hasUpdates = true;
        const entry = {
          id: `edit_${eventType}_${Date.now()}`,
          type: eventType.replace("edit.", "") as
            | "read"
            | "start"
            | "end"
            | "security_check",
          path,
          timestamp: Date.now(),
          duration_ms: payload.duration_ms as number | undefined,
          status: payload.status as "passed" | "failed" | undefined,
          content: payload.content as string | undefined,
        };
        editEntries.push(entry);
        break;
      }
      case "preview.ready": {
        previewUrl = String(payload.url ?? "");
        if (previewUrl) {
          hasUpdates = true;
          assistantEvents.push({
            type: "preview_ready",
            content: previewUrl,
            timestamp: Date.now(),
          });
        }
        break;
      }
      case "suggestion": {
        hasUpdates = true;
        const suggestion: SuggestionEntry = {
          id: String(payload.id ?? `suggestion_${Date.now()}`),
          label: String(payload.label ?? "Suggestion"),
          options: Array.isArray(payload.options)
            ? payload.options.map(String)
            : [],
          timestamp: new Date(eventTimestamp).getTime(),
        };
        chatItems.push({
          type: "suggestion",
          id: suggestion.id,
          timestamp: suggestion.timestamp,
          suggestion,
        });
        break;
      }
      case "error":
      case "stream.error": {
        hasUpdates = true;
        chatItems.push({
          type: "error",
          id: `error_${Date.now()}`,
          message: String(payload.message ?? "Stream error"),
          scope: eventType === "stream.error" ? "runtime" : "llm",
          details: payload.details as string | undefined,
          timestamp: new Date(eventTimestamp).getTime(),
        });
        break;
      }
      case "stream.complete":
      case "stream.failed":
        pushAssistantMessage(eventTimestamp);
        break;
      default:
        break;
    }
  };

  const build = (projectId: string, chatId: string | null) => {
    const userMessageId = `msg_user_${Date.now()}`;
    chatItems.unshift({
      type: "message",
      id: userMessageId,
      timestamp: new Date(createdAt).getTime(),
      message: {
        id: userMessageId,
        role: "user",
        content: prompt,
        events: [
          {
            type: "text",
            content: prompt,
            timestamp: Date.now(),
          },
        ],
        timestamp: new Date(createdAt).getTime(),
        isStreaming: false,
      },
    });
    pushAssistantMessage();
    if (progressMode && progressSteps.length > 0) {
      chatItems.push({
        type: "progress",
        id: `progress_${Date.now()}`,
        mode: progressMode,
        steps: progressSteps,
        timestamp: new Date(createdAt).getTime(),
      });
    }

    if (editEntries.length > 0) {
      chatItems.push({
        type: "editTimeline",
        id: `edit_${Date.now()}`,
        entries: editEntries,
        timestamp: new Date(createdAt).getTime(),
      });
    }

    const code = Array.from(filesystem.values());
    const preview = previewUrl ? [{ url: previewUrl }] : [];

    const storageData: BuilderSnapshot = {
      chat: chatItems.length > 0 ? chatItems : null,
      code: code.length > 0 ? code : null,
      preview: preview.length > 0 ? preview : null,
      metadata: {
        project_id: projectId,
        chat_id: chatId ?? "",
        input_prompt: prompt,
      },
    };

    return storageData as unknown as PromptHistoryStorage;
  };

  return { handleEvent, build, hasUpdates: () => hasUpdates };
};

export async function POST(request: NextRequest) {
  let payload: {
    project_id?: string;
    chat_id?: string;
    prompt?: string;
    model_family?: string;
    model_name?: string;
  } | null = null;

  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };


  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body" },
      { status: 400, headers: corsHeaders }
    );
  }

  if (!payload?.project_id || !payload?.prompt) {
    return NextResponse.json(
      { error: "Missing required fields: project_id, prompt" },
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    console.log(
      "[ai/stream] Using provider stream:",
      process.env.NEXT_PUBLIC_SSE_ENDPOINT
    );
    const snapshotBuilder = createSnapshotBuilder(
      payload.prompt,
      new Date().toISOString()
    );
  const providerResponse = await callAiStream({
    projectId: payload.project_id,
    conversationId: payload.chat_id,
    prompt: payload.prompt,
    modelFamily: payload.model_family,
    modelName: payload.model_name,
  });
  console.log(providerResponse, "Provider Response");
  if (!providerResponse.ok) {
    const details = await providerResponse.text();
    return NextResponse.json(
      { error: "AI provider error", details },
      { status: providerResponse.status, headers: corsHeaders }
    );
  }

  if (!providerResponse.body) {
    return NextResponse.json(
      { error: "AI provider did not return a stream" },
      { status: 502, headers: corsHeaders }
    );
  }

  const reader = providerResponse.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let shouldPersist = false;
  let streamClosedNormally = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            streamClosedNormally = true;
            break;
          }
          if (value) {
            try {
              controller.enqueue(value);
              buffer += decoder.decode(value, { stream: true });

              const parts = buffer.split("\n\n");
              buffer = parts.pop() ?? "";

              for (const part of parts) {
                if (!part.trim()) continue;
                const envelope = parseSseMessage(part);
                if (!envelope) continue;
                snapshotBuilder.handleEvent(envelope);
                if (
                  envelope.event_type === "stream.complete" ||
                  envelope.event_type === "stream.failed" ||
                  envelope.event_type === "stream.error"
                ) {
                  shouldPersist = true;
                }
              }
            } catch (enqueueError) {
              console.error("[ai/stream] Error enqueueing chunk:", enqueueError);
              // Continue processing even if one chunk fails
            }
          }
        }

        // Process remaining buffer
        if (buffer.trim()) {
          const envelope = parseSseMessage(buffer);
          if (envelope) {
            snapshotBuilder.handleEvent(envelope);
            if (
              envelope.event_type === "stream.complete" ||
              envelope.event_type === "stream.failed" ||
              envelope.event_type === "stream.error"
            ) {
              shouldPersist = true;
            }
          }
        }

        // Persist snapshot if needed
        const projectId = payload?.project_id ?? "";
        if (projectId) {
          try {
            const resolvedChatId = await getProjectChatId(projectId);
            const snapshot = snapshotBuilder.build(projectId, resolvedChatId);
            if (shouldPersist || snapshotBuilder.hasUpdates()) {
              if (resolvedChatId) {
                await persistPromptHistory({
                  projectId,
                  projectChatId: resolvedChatId,
                  storageData: snapshot,
                });
              } else {
                console.error(
                  "[ai/stream] Missing project_chat_id; skipping snapshot persist"
                );
              }
            }
          } catch (persistError) {
            console.error("[ai/stream] Failed to persist snapshot:", persistError);
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Stream error";
        const errorDetails =
          error instanceof Error && error.cause ? String(error.cause) : undefined;
        const errorCode =
          error instanceof Error && (error.cause as { code?: string } | undefined)?.code
            ? (error.cause as { code?: string }).code
            : undefined;
        const isSocketTermination =
          errorCode === "UND_ERR_SOCKET" ||
          errorMessage.toLowerCase().includes("terminated") ||
          (errorDetails ?? "").toLowerCase().includes("other side closed");

        if (isSocketTermination) {
          streamClosedNormally = true;
          console.warn("[ai/stream] Provider closed stream early.");
          return;
        }

        console.error("[ai/stream] Stream processing error:", error);

        // Try to send error as SSE event before closing
        try {
          const errorEvent = `event: stream.error\ndata: ${JSON.stringify({
            event_type: "stream.error",
            payload: {
              message: errorMessage,
              details: errorDetails,
              scope: "runtime",
            },
            timestamp: new Date().toISOString(),
          })}\n\n`;
          controller.enqueue(new TextEncoder().encode(errorEvent));
        } catch (sendError) {
          console.error("[ai/stream] Failed to send error event:", sendError);
        }

        // Don't call controller.error() - instead close gracefully
        // This allows the client to receive the error event
      } finally {
        try {
          if (!streamClosedNormally) {
            reader.cancel().catch(() => {
              // Ignore cancel errors
            });
          }
        } catch {
          // Ignore cleanup errors
        }
        controller.close();
      }
    },
    cancel() {
      try {
        reader.cancel().catch(() => {
          // Ignore cancel errors
        });
      } catch {
        // Ignore cancel errors
      }
    },
  });

    return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      ...corsHeaders,
      
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const cause =
      err instanceof Error && err.cause ? String(err.cause) : undefined;
    console.error("[ai/stream] Failed:", message, err);
    return NextResponse.json(
      { error: message, cause },
      { status: 500, headers: corsHeaders }
    );
  }
}

// Add OPTIONS handler for CORS preflight
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      Connection: "keep-alive"
    },
  });
}
