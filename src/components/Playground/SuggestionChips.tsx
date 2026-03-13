"use client";

import { usePlaygroundStore } from "@/stores/playground-store";
import { cn } from "@/lib/utils";
import { notifyKey } from "@/lib/notify";

interface SuggestionChipsProps {
  suggestionId?: string;
}

export function SuggestionChips({ suggestionId }: SuggestionChipsProps = {}) {
  const { suggestions, removeSuggestion, projectId } = usePlaygroundStore();

  // If suggestionId is provided, render only that suggestion
  // Otherwise, render all suggestions (for backward compatibility)
  const suggestionsToRender = suggestionId
    ? suggestions.filter((s) => s.id === suggestionId)
    : suggestions;

  if (suggestionsToRender.length === 0) return null;

  const handleSuggestionClick = async (
    suggestionId: string,
    option: string
  ) => {
    if (!projectId) {
      notifyKey("playground.suggestion.projectId.missing");
      return;
    }

    try {
      notifyKey("playground.suggestion.disabled");
      removeSuggestion(suggestionId);
    } catch (error) {
      notifyKey("playground.suggestion.submit.failed", { params: { error } });
    }
  };

  return (
    <div className="mb-4 space-y-3">
      {suggestionsToRender.map((suggestion) => (
        <div key={suggestion.id} className="space-y-2">
          <p className="text-sm font-medium text-[#192028]">
            {suggestion.label}
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestion?.options?.map((option, index) => (
              <button
                type="button"
                key={option}
                onClick={() => handleSuggestionClick(suggestion.id, option)}
                className={cn(
                  "px-4 py-2 rounded-full text-sm font-medium",
                  "border border-[#E3ECF5] bg-white text-[#192028]",
                  "hover:bg-[#F4F6F9] hover:border-[#435260]",
                  "transition-colors"
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
