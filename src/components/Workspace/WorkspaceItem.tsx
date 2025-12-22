"use client";

import { Workspace } from "./types";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface WorkspaceItemProps {
  workspace: Workspace;
  isSelected?: boolean;
  onClick?: () => void;
  showCheckmark?: boolean;
}

export function WorkspaceItem({
  workspace,
  isSelected = false,
  onClick,
  showCheckmark = false,
}: WorkspaceItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors text-left",
        "hover:bg-[#F4F6F9]",
        isSelected && "bg-[#F4F6F9]"
      )}
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-medium text-sm flex-shrink-0"
        style={{ backgroundColor: workspace.iconColor }}
      >
        {workspace.icon}
      </div>
      <span className="flex-1 text-sm text-[#192028] font-medium">
        {workspace.name}
      </span>
      {showCheckmark && isSelected && (
        <Check className="w-4 h-4 text-[#435260] flex-shrink-0" />
      )}
    </button>
  );
}

