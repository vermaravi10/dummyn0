"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleHelp } from "lucide-react";
import { notify } from "@/lib/notify";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type KnowledgeGuideItem = {
  title: string;
  description: string;
};

interface KnowledgeContentProps {
  title: string;
  intro: string;
  inputTooltip: string;
  entityId: string | null;
  maxWords: number;
  guideItems: readonly KnowledgeGuideItem[];
  loadKnowledge: (entityId: string) => Promise<string>;
  updateKnowledge: (entityId: string, content: string) => Promise<string>;
}

const countWords = (value: string) =>
  value.trim().split(/\s+/).filter(Boolean).length;

export function KnowledgeContent({
  title,
  intro,
  inputTooltip,
  entityId,
  maxWords,
  guideItems,
  loadKnowledge,
  updateKnowledge,
}: KnowledgeContentProps) {
  const [initialContent, setInitialContent] = useState("");
  const [content, setContent] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  const wordCount = useMemo(() => countWords(content), [content]);
  const isAtOrOverWordLimit = wordCount >= maxWords;
  const isOverWordLimit = wordCount > maxWords;
  const hasChanges = useMemo(
    () => content !== initialContent,
    [content, initialContent],
  );

  const handleLoad = useCallback(async () => {
    if (!entityId) {
      setInitialContent("");
      setContent("");
      return;
    }

    setIsLoading(true);
    try {
      const loadedContent = await loadKnowledge(entityId);
      const safeContent = loadedContent || "";
      setInitialContent(safeContent);
      setContent(safeContent);
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : `Failed to load ${title}`,
      );
    } finally {
      setIsLoading(false);
    }
  }, [entityId, loadKnowledge, title]);

  useEffect(() => {
    void handleLoad();
  }, [handleLoad]);

  const handleDiscard = () => {
    setContent(initialContent);
  };

  const handleUpdate = async () => {
    if (!entityId || isOverWordLimit) return;

    setIsUpdating(true);
    try {
      const updatedContent = await updateKnowledge(entityId, content);
      const safeContent = updatedContent || "";
      setInitialContent(safeContent);
      setContent(safeContent);
      notify.success(`${title} updated`, { variant: "solid" });
    } catch (error) {
      notify.error(
        error instanceof Error ? error.message : `Failed to update ${title}`,
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden">
      <div className="min-w-0 flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
        <div className="sticky top-0 z-10 hidden bg-white pb-3 md:block">
          <h2 className="text-lg font-semibold text-[#192028]">{title}</h2>
          <p className="mt-2 text-xs font-semibold text-[#192028]">
            Instructions &amp; Guidelines
          </p>
          <p className="mt-1 text-xs text-[#6A6E72]">{intro}</p>
        </div>

        <div className="mt-0 rounded-xl border border-[#E3ECF5] bg-white p-4 md:mt-3">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {guideItems.map((item) => (
              <div key={item.title} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0E9F6E]" />
                <div>
                  <p className="text-xs font-semibold text-[#192028]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#6A6E72]">"{item.description}"</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <label
              htmlFor="knowledge-description"
              className="text-sm font-semibold text-[#192028]"
            >
              <span className="md:hidden">Input</span>
              <span className="hidden md:inline">Description</span>
            </label>
            <span
              className="inline-flex cursor-help"
              title={inputTooltip}
              aria-label={inputTooltip}
            >
              <CircleHelp className="h-4 w-4 text-[#6A6E72]" />
            </span>
          </div>

          <span
            className={cn(
              "hidden text-xs font-medium sm:text-sm md:inline",
              isAtOrOverWordLimit ? "text-[#D32822]" : "text-[#6A6E72]",
            )}
          >
            {wordCount}/{maxWords} words
          </span>
        </div>

        <div className="relative mt-2 min-w-0">
          <Textarea
            id="knowledge-description"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Set coding style, conventions, and preferences for AI generated work..."
            className={cn(
              "min-h-[220px] rounded-xl border p-3 pb-10 text-sm leading-7 text-[#192028] placeholder:text-[#ABB4BC] resize-none md:min-h-[260px]",
              "border-[#E3ECF5] focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:outline-none",
              isOverWordLimit ? "border-[#D32822]" : "border-[#E3ECF5]",
            )}
            disabled={isLoading || isUpdating || !entityId}
          />
          <span
            className={cn(
              "pointer-events-none absolute bottom-2 right-3 text-xs font-medium md:hidden",
              isAtOrOverWordLimit ? "text-[#D32822]" : "text-[#6A6E72]",
            )}
          >
            {wordCount}/{maxWords}
          </span>
          {isOverWordLimit ? (
            <p className="mt-2 text-xs text-[#D32822]">
              Please keep this description within {maxWords} words.
            </p>
          ) : null}
        </div>

        {hasChanges ? (
          <div className="sticky bottom-0 mt-4 flex items-center justify-end gap-3 bg-white pb-2 pt-3 md:static md:bg-transparent md:pb-0 md:pt-0">
            <Button
              type="button"
              variant="secondary"
              className="h-10 flex-1 rounded-full md:w-[160px] md:flex-none md:rounded-[12px]"
              onClick={handleDiscard}
              disabled={isUpdating}
            >
              Discard
            </Button>
            <Button
              type="button"
              variant="default"
              className="h-10 flex-1 rounded-full md:w-[160px] md:flex-none md:rounded-[12px]"
              onClick={handleUpdate}
              loading={isUpdating}
              disabled={isLoading || !entityId || isOverWordLimit}
            >
              Update
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
