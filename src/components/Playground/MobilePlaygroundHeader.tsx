"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Share2 } from "lucide-react";
import { Project } from "./types";
import { MobileGitIntegration } from "./GitIntegrationUI";

interface MobilePlaygroundHeaderProps {
  project: Project;
  onConfigureGithub?: () => void;
  onSyncEnabledGithub?: () => void;
}

export function MobilePlaygroundHeader({
  project,
  onConfigureGithub,
  onSyncEnabledGithub,
}: MobilePlaygroundHeaderProps) {
  return (
    <header className="h-14 flex-shrink-0 border-b border-[#E3ECF5] px-4 flex items-center justify-between" style={{ backgroundColor: "#F7F9FF" }}>
      {/* Left - Menu */}
      <button className="w-8 h-8 flex items-center justify-center text-[#192028]">
        <svg
          width="20"
          height="14"
          viewBox="0 0 20 14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <line x1="1" y1="1" x2="19" y2="1" />
          <line x1="1" y1="7" x2="19" y2="7" />
          <line x1="1" y1="13" x2="19" y2="13" />
        </svg>
      </button>

      {/* Center - Project Name */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors text-sm font-medium text-[#192028] max-w-[240px]">
            <span className="truncate">{project.name}</span>
            <ChevronDown className="w-4 h-4 flex-shrink-0 text-[#6A6E72]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-72">
          <DropdownMenuItem>
            <span className="truncate">{project.name}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Right - Actions */}
      <div className="flex items-center gap-2">
        <button className="w-8 h-8 flex items-center justify-center text-[#6A6E72] hover:text-[#192028] transition-colors">
          <Share2 className="w-5 h-5" />
        </button>
        <MobileGitIntegration
          onConfigure={onConfigureGithub}
          onSyncEnabled={onSyncEnabledGithub}
        />
      </div>
    </header>
  );
}
