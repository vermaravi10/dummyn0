// SSE Service for handling Server-Sent Events
import { SSEEvent, SSEEventEnvelope } from "@/components/Playground/sse-types";
import { DEFAULT_MODEL_FAMILY } from "@/lib/model-family";
import { ApiError } from "@/lib/api/client";
import { playgroundHttp } from "@/lib/api/playground-http-client";

export interface SSECallbacks {
  onEvent?: (event: SSEEvent) => void;
  onError?: (error: Error) => void;
  onComplete?: () => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export class SSEService {
  private eventSource: EventSource | null = null;
  private abortController: AbortController | null = null;
  private callbacks: SSECallbacks = {};
  private isConnected = false;

  connect(
    url: string,
    callbacks: SSECallbacks,
    projectId: string,
    conversationId?: string,
    prompt?: string,
    bodyOverride?: Record<string, unknown>,
    requestHeaders?: Record<string, string>,
  ): void {
    this.callbacks = callbacks;
    this.disconnect(); // Close any existing connection

    try {
      // If prompt is provided, use fetch with ReadableStream (POST request)
      // Otherwise use EventSource (GET request)
      if (prompt || bodyOverride) {
        // Handle async connectWithPost - catch errors properly
        this.connectWithPost(
          url,
          callbacks,
          projectId,
          conversationId,
          prompt || "",
          bodyOverride,
          requestHeaders,
        ).catch((error) => {
          this.isConnected = false;
          const errorMessage =
            error instanceof Error ? error.message : "Connection failed";
          console.error("SSE connection error:", errorMessage);

          // Provide helpful CORS error message
          if (
            errorMessage.includes("CORS") ||
            errorMessage.includes("Failed to fetch") ||
            errorMessage.includes("NetworkError")
          ) {
            console.error(
              "CORS Error detected. Backend needs to allow:",
              window.location.origin,
            );
            this.callbacks.onError?.(
              new Error(
                `CORS Error: Backend at ${url} needs to allow requests from ${window.location.origin}`,
              ),
            );
          } else {
            this.callbacks.onError?.(
              error instanceof Error ? error : new Error(errorMessage),
            );
          }
        });
      } else {
        // Build URL with query params for GET request
        const urlObj = url.startsWith("http")
          ? new URL(url)
          : new URL(url, window.location.origin);
        urlObj.searchParams.set("project_id", projectId);
        if (conversationId) {
          urlObj.searchParams.set("conversation_id", conversationId);
        }

        this.eventSource = new EventSource(urlObj.toString());
        this.isConnected = true;

        this.eventSource.onopen = () => {
          this.callbacks.onOpen?.();
        };

        this.eventSource.onerror = (error) => {
          const err = new Error("SSE connection error");
          this.callbacks.onError?.(err);
          // Don't auto-reconnect on error - let user control
        };

        this.eventSource.onmessage = (messageEvent) => {
          try {
            const envelope: SSEEventEnvelope = JSON.parse(messageEvent.data);
            const event = this.parseEvent(envelope);
            if (event) {
              this.callbacks.onEvent?.(event);
            }
          } catch (error) {
            console.error("Failed to parse SSE event:", error);
            this.callbacks.onError?.(
              error instanceof Error ? error : new Error("Parse error"),
            );
          }
        };

        // Listen for specific event types
        const eventTypes = [
          "chat.message",
          "chat.question",
          "chat.suggestion",
          "chat.operation",
          "thinking.start",
          "thinking.end",
          "progress.init",
          "progress.update",
          "progress.transition",
          "fs.create",
          "fs.add",
          "fs.patch",
          "fs.write",
          "fs.delete",
          "edit.read",
          "edit.start",
          "edit.end",
          "edit.security_check",
          "build.start",
          "build.log",
          "build.error",
          "preview.ready",
          "version.created",
          "version.deployed",
          "suggestion",
          "ui.multiselect",
          "error",
          "stream.complete",
          "stream.done",
          "stream.await_input",
          "stream.failed",
          "stream.error",
        ];

        eventTypes.forEach((eventType) => {
          this.eventSource?.addEventListener(
            eventType,
            (event: MessageEvent) => {
              try {
                const envelope: SSEEventEnvelope = JSON.parse(event.data);
                const parsedEvent = this.parseEvent(envelope);
                if (parsedEvent) {
                  this.callbacks.onEvent?.(parsedEvent);
                }
              } catch (error) {
                console.error(`Failed to parse ${eventType} event:`, error);
              }
            },
          );
        });
      }
    } catch (error) {
      this.isConnected = false;
      this.callbacks.onError?.(
        error instanceof Error ? error : new Error("Connection failed"),
      );
    }
  }

  private async connectWithPost(
    url: string,
    callbacks: SSECallbacks,
    projectId: string,
    conversationId: string | undefined,
    prompt: string,
    bodyOverride?: Record<string, unknown>,
    requestHeaders?: Record<string, string>,
  ): Promise<void> {
    this.abortController = new AbortController();
    this.isConnected = true;

    try {
      const requestBody =
        bodyOverride ?? {
          prompt: prompt,
          user_input: prompt,
          model_family: DEFAULT_MODEL_FAMILY,
          requested_model: DEFAULT_MODEL_FAMILY,
          stream: true,
          project_id: projectId,
          chat_id: conversationId,
        };
      const isSeedFlowProject =
        typeof projectId === "string" && projectId.startsWith("prj_");
      if (isSeedFlowProject) {
        console.info("[N0 Seed Debug] /generate request starting", {
          projectId,
          endpoint: url,
        });
      }
      // Call API with POST request containing prompt, model info, and project_id
      const response = await playgroundHttp
        .requestRaw({
          path: url,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
            ...(isSeedFlowProject ? { "X-N0-Seed-Flow": "1" } : {}),
            ...(requestHeaders ?? {}),
          },
          body: requestBody,
          signal: this.abortController.signal,
        })
        .catch((error) => {
          if (!(error instanceof ApiError)) throw error;

          const errorDetails =
            typeof error.payload === "string"
              ? error.payload
              : JSON.stringify(error.payload ?? {});
          const errorMessage = `HTTP error! status: ${error.status} - ${errorDetails}`;
          console.error("API Error:", errorMessage);

          if (error.status === 0 || error.status === 503) {
            throw new Error(
              `Service unavailable (${error.status}). Check if backend is running and CORS is configured.`,
            );
          }

          throw new Error(errorMessage);
        });
      if (isSeedFlowProject) {
        console.info("[N0 Seed Debug] /generate response", {
          status: response.status,
          ok: response.ok,
        });
      }
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (!response.body) {
        throw new Error("Response body is null");
      }

      this.callbacks.onOpen?.();

      // Read the stream
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          this.callbacks.onComplete?.();
          break;
        }

        // Decode chunk and add to buffer
        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE messages (lines ending with \n\n or \n\n\n)
        // SSE format can be:
        // data: {...}\n\n
        // or
        // event: event_type\ndata: {...}\n\n
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || ""; // Keep incomplete message in buffer

        for (const message of parts) {
          if (message.trim() === "") continue;

          let eventType: string | null = null;
          let dataLine: string | null = null;

          // Parse SSE message lines
          const lines = message.split("\n");
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              eventType = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              dataLine = line.slice(6).trim();
            }
          }

          // If no event type specified, use data line directly
          if (dataLine) {
            try {
              const envelope: SSEEventEnvelope = JSON.parse(dataLine);
              console.log("SSE Envelope parsed:", envelope);
              const event = this.parseEvent(envelope);
              if (event) {
                console.log("SSE Event parsed:", event.event_type, event);
                this.callbacks.onEvent?.(event);
              } else {
                console.warn("Failed to parse event from envelope:", envelope);
              }
            } catch (error) {
              console.error(
                "Failed to parse SSE data:",
                error,
                "Data:",
                dataLine,
              );
            }
          } else {
            console.warn("SSE message has no data line:", message);
          }
        }
      }
    } catch (error) {
      console.log(error);
      if (error instanceof Error && error.name === "AbortError") {
        // User cancelled - this is expected
        this.callbacks.onClose?.();
      } else {
        this.isConnected = false;
        const errorMessage =
          error instanceof Error ? error.message : "Connection failed";

        // Provide helpful error messages
        if (
          errorMessage.includes("Failed to fetch") ||
          errorMessage.includes("NetworkError")
        ) {
          this.callbacks.onError?.(
            new Error(
              `Network error: Cannot connect to ${url}. Check CORS configuration and ensure backend is running.`,
            ),
          );
        } else {
          this.callbacks.onError?.(
            error instanceof Error ? error : new Error(errorMessage),
          );
        }
      }
    }
  }

  private parseEvent(envelope: SSEEventEnvelope): SSEEvent | null {
    // Map envelope to typed event
    return {
      ...envelope,
      event_type: envelope.event_type,
      payload: envelope.payload,
    } as SSEEvent;
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
      this.isConnected = false;
      this.callbacks.onClose?.();
    }
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
      this.isConnected = false;
      this.callbacks.onClose?.();
    }
  }

  getIsConnected(): boolean {
    return (
      this.isConnected &&
      (this.eventSource?.readyState === EventSource.OPEN ||
        this.abortController !== null)
    );
  }
}

// Singleton instance
export const sseService = new SSEService();
