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

const countCharacters = (value: string) => value.length;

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

  const characterCount = useMemo(() => countCharacters(content), [content]);
  const isAtOrOverWordLimit = characterCount >= maxWords;
  const isOverWordLimit = characterCount > maxWords;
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
    <div className="flex h-full min-w-0 flex-col">
      <div
        className={cn(
          "min-w-0 sm:overflow-auto lg:overflow-visible pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent",
          hasChanges ? "pb-24 md:pb-0" : "pb-4",
        )}
      >
        <div className="sticky top-0 z-10 bg-white pb-3">
          <h2 className="hidden text-lg font-semibold text-[#192028] md:block">
            {title}
          </h2>
          <p className="text-xl font-semibold text-[#192028] md:mt-2 md:text-xs">
            Instructions &amp; Guidelines
          </p>
          <p className="mt-1 text-sm leading-6 text-[#6A6E72] md:text-xs md:leading-5">
            {intro}
          </p>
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
          <div className="flex items-center gap-1">
            <label
              htmlFor="knowledge-description"
              className="text-sm font-semibold text-[#192028]"
            >
              <span className="md:hidden">Input</span>
              <span className="hidden md:inline">Description</span>
            </label>
            <span className="group relative inline-flex">
              <button
                type="button"
                className="inline-flex cursor-pointer focus-visible:outline-none"
                aria-label={inputTooltip}
              >
                <CircleHelp className="h-[16px] w-[16px] text-[#6A6E72]" />
              </button>
              <span
                role="tooltip"
                className="pointer-events-none invisible absolute left-full top-1/2 z-20 ml-2 w-[272px] -translate-y-1/2 h-[72px] rounded-[10px] border border-[#E3E7ED] bg-white px-3 py-2 text-sm leading-5 text-[#5F6368] opacity-0 shadow-[0_8px_24px_rgba(15,23,42,0.08)] transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
              >
                {inputTooltip}
              </span>
            </span>
          </div>
        </div>

        <div className="mt-2 min-w-0">
          <div className="relative min-w-0">
            <Textarea
              id="knowledge-description"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Set coding style, conventions, and preferences for AI generated work..."
              className={cn(
                "rounded-xl border p-3 pb-3 text-sm leading-7 text-[#192028] placeholder:text-[#ABB4BC] resize-none",
                "h-[180px] min-h-[180px] max-h-[180px] lg:h-[220px] lg:min-h-[220px] lg:max-h-[220px] flex-none",
                "overflow-y-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                "border-[#E8E9EA] outline-none focus:outline-none focus:ring-0 focus:ring-offset-0 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0",
                isOverWordLimit ? "border-[#D32822]" : "border-[#E3ECF5]",
              )}
              disabled={isLoading || isUpdating || !entityId}
            />
            <span
              className={cn(
                "pointer-events-none absolute bottom-3 right-4 text-xs font-medium",
                isAtOrOverWordLimit ? "text-[#D32822]" : "text-[#6A6E72]",
              )}
            >
              {characterCount}/{maxWords}
            </span>
          </div>

          {isOverWordLimit ? (
            <p className="mt-1 text-xs font-medium text-[#D32822]">
              character limit exceeded
            </p>
          ) : null}

          <div
            className={cn(
              "mt-3 hidden min-w-0 items-center justify-end gap-3 md:flex",
              "min-h-[32px]",
              hasChanges ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <Button
              type="button"
              variant="secondary"
              className="h-[32px] flex-1 rounded-full px-[16px] py-[12px] focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 md:w-[80px] md:flex-none md:rounded-[24px]"
              onClick={handleDiscard}
              disabled={isUpdating}
            >
              Discard
            </Button>
            <Button
              type="button"
              variant="default"
              className="h-[32px] flex-1 rounded-full px-[16px] py-[12px] focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 md:w-[80px] md:flex-none md:rounded-[24px]"
              onClick={handleUpdate}
              loading={isUpdating}
              disabled={isLoading || !entityId || isOverWordLimit}
            >
              Update
            </Button>
          </div>
        </div>
      </div>

      <div
        className={cn(
          "flex fixed border rounded-full bottom-0 items-center justify-center left-0 right-0 bg-[white] md:hidden gap-3 p-4",
          hasChanges ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={handleDiscard}
          disabled={isUpdating}
        >
          Discard
        </Button>
        <Button
          type="button"
          variant="default"
          className="w-full"
          onClick={handleUpdate}
          loading={isUpdating}
          disabled={isLoading || !entityId || isOverWordLimit}
        >
          Update
        </Button>
      </div>
    </div>
  );
}

