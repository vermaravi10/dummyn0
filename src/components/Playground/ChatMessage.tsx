"use client";

import { cn } from "@/lib/utils";
import { ChatMessage as ChatMessageType, ChatMessageEvent } from "./types";
import { Lightbulb, Loader2 } from "lucide-react";

interface ChatMessageProps {
  message: ChatMessageType;
}

function ThinkingIndicator({ event }: { event: ChatMessageEvent }) {
  const isActive = event?.metadata?.isActive;

  return (
    <div className="flex items-center gap-2 text-[var(--n0-text-secondary)] text-sm">
      {isActive ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Lightbulb className="w-4 h-4" />
      )}
      <span>{event?.content}</span>
    </div>
  );
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message?.role === "user";
  const isBuildMessage = message?.id?.startsWith("msg_build_");
  const isBuildCancelPrompt = message?.id?.startsWith(
    "msg_user_build_cancel_",
  );

  return (
    <div
      className={cn(
        "flex w-full min-w-0",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] min-w-0 rounded-2xl px-4 py-3",
          isBuildMessage ? "py-2" : "py-3",
          isBuildCancelPrompt && "rounded-full border border-[#E3ECF5] bg-white px-3 py-1.5 shadow-sm",
          isUser
            ? isBuildCancelPrompt
              ? "text-[var(--n0-text-primary)]"
              : "bg-[#E4E6F2] text-[var(--n0-text-primary)]"
            : "bg-transparent text-[var(--n0-text-primary)]",
        )}
      >
        {isUser ? (
          // User messages: Simple text display
          <p
            className={cn(
              "text-sm leading-relaxed whitespace-pre-wrap break-words",
              isBuildCancelPrompt && "text-xs leading-5",
            )}
          >
            {message?.content}
          </p>
        ) : (
          // Assistant messages: Event-based rendering
          <div className="space-y-4 min-w-0">
            {message?.events?.map((event) => {
              const key = `${message?.id ?? "message"}-event-${
                event?.type ?? "unknown"
              }-${String(event?.content ?? "").slice(0, 36)}-${
                event?.timestamp ?? "no-timestamp"
              }`;
              switch (event?.type) {
                case "thinking":
                  return <ThinkingIndicator key={key} event={event} />;
                case "text":
                  return (
                    <p
                      key={key}
                      className="text-sm leading-relaxed whitespace-pre-wrap break-words"
                    >
                      {event?.content}
                    </p>
                  );
                case "code":
                  return (
                    <pre
                      key={key}
                      className="bg-[#1E1E1E] text-[#D4D4D4] text-xs p-3 rounded-lg overflow-x-auto font-mono"
                    >
                      {event?.content}
                    </pre>
                  );
                case "file_create":
                case "file_update":
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2 px-3 py-2 bg-[var(--n0-bg-hover)] rounded-lg text-sm"
                    >
                      <span className="text-[var(--n0-text-secondary)]">
                        {event.type === "file_create"
                          ? "ðŸ“„ Created"
                          : "âœï¸ Updated"}
                        :
                      </span>
                      <span className="font-mono text-[var(--n0-text-primary)]">
                        {event?.content}
                      </span>
                    </div>
                  );
                case "error":
                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2 px-3 py-2 bg-[#FEE2E2] text-[#DC2626] rounded-lg text-sm"
                    >
                      <span>âš ï¸ {event?.content}</span>
                    </div>
                  );
                default:
                  return null;
              }
            })}
          </div>
        )}
      </div>
    </div>
  );
}
