"use client";

import { cn } from "@/lib/utils";
import { ChatMessage as ChatMessageType, ChatMessageEvent } from "./types";
import { Lightbulb, Loader2 } from "lucide-react";

interface ChatMessageProps {
  message: ChatMessageType;
}

function ThinkingIndicator({ event }: { event: ChatMessageEvent }) {
  const isActive = event.metadata?.isActive;

  return (
    <div className="flex items-center gap-2 text-[#6A6E72] text-sm">
      {isActive ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Lightbulb className="w-4 h-4" />
      )}
      <span>{event.content}</span>
    </div>
  );
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message?.role === "user";

  return (
    <div
      className={cn(
        "flex w-full mb-2",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-3",
          isUser
            ? "bg-[#D4E4FF] text-[#192028]"
            : "bg-transparent text-[#192028]"
        )}
      >
        {isUser ? (
          // User messages: Simple text display
          <p className="text-sm leading-relaxed whitespace-pre-wrap">
            {message?.content}
          </p>
        ) : (
          // Assistant messages: Event-based rendering
          <div className="space-y-1">
            {message?.events?.map((event, index) => {
              switch (event?.type) {
                case "thinking":
                  return (
                    <ThinkingIndicator
                      key={`${message?.id}-event-${index}`}
                      event={event}
                    />
                  );
                case "text":
                  return (
                    <p
                      key={`${message?.id}-event-${index}`}
                      className="text-sm leading-relaxed whitespace-pre-wrap"
                    >
                      {event?.content}
                    </p>
                  );
                case "code":
                  return (
                    <pre
                      key={`${message?.id}-event-${index}`}
                      className="bg-[#1E1E1E] text-[#D4D4D4] text-xs p-3 rounded-lg overflow-x-auto font-mono"
                    >
                      {event?.content}
                    </pre>
                  );
                case "file_create":
                case "file_update":
                  return (
                    <div
                      key={`${message?.id}-event-${index}`}
                      className="flex items-center gap-2 px-3 py-2 bg-[#F4F6F9] rounded-lg text-sm"
                    >
                      <span className="text-[#6A6E72]">
                        {event.type === "file_create"
                          ? "📄 Created"
                          : "✏️ Updated"}
                        :
                      </span>
                      <span className="font-mono text-[#192028]">
                        {event?.content}
                      </span>
                    </div>
                  );
                case "error":
                  return (
                    <div
                      key={`${message?.id}-event-${index}`}
                      className="flex items-center gap-2 px-3 py-2 bg-[#FEE2E2] text-[#DC2626] rounded-lg text-sm"
                    >
                      <span>⚠️ {event?.content}</span>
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
