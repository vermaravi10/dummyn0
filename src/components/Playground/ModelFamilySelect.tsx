"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { MODEL_FAMILY_VALUES, type ModelFamily } from "@/lib/model-family";
import { usePlaygroundStore } from "@/stores/playground-store";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

interface ModelFamilySelectProps {
  disabled?: boolean;
  /** Compact trigger for mobile inline row */
  size?: "default" | "compact";
  className?: string;
}

export function ModelFamilySelect({
  disabled = false,
  size = "default",
  className,
}: ModelFamilySelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const modelFamily = usePlaygroundStore((s) => s.modelFamily);
  const setModelFamily = usePlaygroundStore((s) => s.setModelFamily);

  return (
    <DropdownMenu onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild disabled={disabled}>
        <button
          type="button"
          aria-label="Model family"
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-[#E3ECF5] bg-white text-[#192028] cursor-pointer hover:bg-[#F4F6F9] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#D4E4FF]",
            size === "compact"
              ? "h-7 md:h-8 px-2 md:px-2.5 text-xs md:text-sm"
              : "h-8 px-2.5 text-sm",
            disabled && "opacity-50 pointer-events-none",
            className,
          )}
        >
          <span className="font-medium tabular-nums">
            {modelFamily?.toUpperCase()}
          </span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-200 ease-out",
              isOpen && "rotate-180",
            )}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="model-family-dropdown-content z-[1600] min-w-[10rem] rounded-xl border border-[#E3ECF5] bg-white p-1 shadow-xl"
      >
        <DropdownMenuRadioGroup
          value={modelFamily}
          onValueChange={(v) => setModelFamily(v as ModelFamily)}
        >
          {MODEL_FAMILY_VALUES.map((value) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              // shadcn's DropdownMenuRadioItem defaults to cursor-default;
              // override so hovering any model family row shows a hand
              // pointer consistent with other clickable controls.
              className="cursor-pointer rounded-lg py-2 text-sm text-[#192028] hover:bg-[#F4F6F9] focus:bg-[#F4F6F9]"
            >
              {value.toLocaleUpperCase()}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
