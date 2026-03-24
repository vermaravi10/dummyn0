"use client";

import { useState, useCallback, useRef } from "react";
import { Check, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  GUIDELINE_ITEMS,
  MAX_DESCRIPTION_LENGTH,
  DEFAULT_DESCRIPTION,
} from "./knowledge-base-config";

interface KnowledgeBaseState {
  description: string;
  savedDescription: string;
}

export function KnowledgeBaseDetails() {
  const [state, setState] = useState<KnowledgeBaseState>({
    description: DEFAULT_DESCRIPTION,
    savedDescription: DEFAULT_DESCRIPTION,
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isDirty = state?.description !== state?.savedDescription;
  const charCount = state?.description?.length ?? 0;
  const isOverLimit = charCount > MAX_DESCRIPTION_LENGTH;

  const handleDescriptionChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const value = e?.target?.value ?? "";
      setState((prev) => ({ ...prev, description: value }));
    },
    [],
  );

  const handleDiscard = useCallback(() => {
    setState((prev) => ({ ...prev, description: prev?.savedDescription }));
    textareaRef?.current?.blur();
  }, []);

  const handleUpdate = useCallback(() => {
    if (isOverLimit) return;
    setState((prev) => ({ ...prev, savedDescription: prev?.description }));
  }, [isOverLimit]);

  return (
    <div className="flex h-full flex-col bg-white md:bg-transparent pb-24 md:pb-6 overflow-hidden">
      <div className="mx-auto w-full max-w-[380px] md:max-w-5xl flex flex-col h-full">
        <h2 className="hidden md:block text-lg font-semibold text-[var(--n0-text-primary)]">
          Knowledge Base
        </h2>

        <div className="flex-1 md:mt-4 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
          {/* Instructions & Guidelines */}
          <section>
            <h3 className="text-sm font-semibold text-[var(--n0-text-primary)]">
              Instructions &amp; Guidelines
            </h3>
            <p className="mt-1 text-xs text-[var(--n0-text-secondary)] leading-relaxed">
              Provide your AI with clear guidelines on how to write, design, and
              maintain your project.
            </p>

            <ul className="mt-4 space-y-2.5">
              {GUIDELINE_ITEMS?.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--n0-text-success)]"
                    strokeWidth={2.5}
                  />
                  <span className="text-xs text-[var(--n0-text-primary)] leading-relaxed">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Description */}
          <section className="mt-6">
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-[var(--n0-text-primary)]">
                Description
              </h3>
              <HelpCircle className="h-3.5 w-3.5 text-[var(--n0-text-muted)]" />
            </div>

            <div className="mt-3 relative">
              <textarea
                ref={textareaRef}
                value={state?.description ?? ""}
                onChange={handleDescriptionChange}
                className={cn(
                  "w-full h-[240px] resize-none overflow-y-auto rounded-xl border bg-white p-4 text-sm text-[var(--n0-text-primary)] leading-relaxed outline-none transition-colors",
                  "placeholder:text-[var(--n0-text-muted)]",
                  "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-track]:bg-transparent",
                  isOverLimit
                    ? "border-[#DC2626] focus:border-[#DC2626]"
                    : "border-[var(--n0-border-secondary)] focus:border-[#435260]",
                )}
                placeholder="Describe your project's coding standards, design guidelines, and best practices..."
              />

              <div className="mt-2 flex justify-end">
                <span
                  className={cn(
                    "text-xs font-medium tabular-nums",
                    isOverLimit ? "text-[#DC2626]" : "text-[var(--n0-text-muted)]",
                  )}
                >
                  {charCount}/{MAX_DESCRIPTION_LENGTH}
                </span>
              </div>
            </div>
          </section>

          {/* Action Buttons - only visible when content is modified */}
          {isDirty ? (
            <div className="mt-4 flex items-center justify-center gap-4 pb-4 md:justify-end">
              <Button
                variant="secondary"
                size="default"
                className="h-11 min-w-[120px] rounded-xl px-8 text-base font-medium md:h-10 md:min-w-0 md:px-6 md:text-sm"
                onClick={handleDiscard}
              >
                Discard
              </Button>
              <Button
                variant="primary"
                size="default"
                className="h-11 min-w-[120px] rounded-xl px-8 text-base font-medium md:h-10 md:min-w-0 md:px-6 md:text-sm"
                disabled={isOverLimit}
                onClick={handleUpdate}
              >
                Update
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

