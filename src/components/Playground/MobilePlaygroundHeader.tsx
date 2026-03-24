"use client";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Rocket, Share2 } from "lucide-react";
import { Project } from "./types";
import { MobileGitIntegration } from "./GitIntegrationUI";
import { MobileShareProject } from "./ShareProjectUI";
import { ProfileMenu } from "@/components/Profile/ProfileMenu";
import type { UserProfile } from "@/components/Profile/types";
import { useUserStore } from "@/stores/user.store";
import { useEffect, useMemo, useState } from "react";

interface MobilePlaygroundHeaderProps {
  project: Project;
  onConfigureGithub?: () => void;
  onSyncEnabledGithub?: () => void;
  onSettingsClick?: () => void;
  
  onPublishClick?: () => void;
  onSignOut?: () => void | Promise<void>;
}

export function MobilePlaygroundHeader({
  project,
  onConfigureGithub,
  onSyncEnabledGithub,
  onSettingsClick,
  onSignOut,
  onPublishClick,
}: MobilePlaygroundHeaderProps) {
  const { name: userName, email: userEmail } = useUserStore();

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const userProfile = useMemo<UserProfile | undefined>(() => {
    const displayName = userName || userEmail || "User";
    const initials =
      displayName
        ?.split(" ")
        ?.map((p: string) => p?.[0])
        ?.join("")
        ?.slice(0, 2)
        ?.toUpperCase() || "U";
    return {
      name: displayName,
      email: userEmail || "",
      initials,
      workspaceName: null,
    };
  }, [userName, userEmail]);

  return (
    <header
      className="h-14 flex-shrink-0 border-b border-[var(--n0-border-primary)] px-4 flex items-center justify-between"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      {/* Left - Profile */}
      {mounted ? (
        <ProfileMenu
          user={userProfile}
          onSettingsClick={onSettingsClick}
          onSignOut={onSignOut}
          iconOnly
        />
      ) : (
        // Render a lightweight placeholder on the server and first client render
        // to avoid SSR hydration mismatches with ProfileMenu which reads window in an effect
        <button
          aria-hidden
          type="button"
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#435260] flex items-center justify-center text-white text-sm font-medium">
            U
          </div>
        </button>
      )}

      {/* Center - Project Name */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-sm font-medium text-[var(--n0-text-primary)] max-w-[240px]"
          >
            <span className="truncate">{project?.name}</span>
            <ChevronDown className="w-4 h-4 flex-shrink-0 text-[var(--n0-text-secondary)]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-72">
          <DropdownMenuItem>
            <span className="truncate">{project?.name}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Right - Actions */}
      <div className="flex items-center gap-2">
        <MobileShareProject />
        {/* <button
          type="button"
          className="w-8 h-8 flex items-center justify-center text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)] transition-colors"
        >
          <Share2 className="w-5 h-5" />
        </button> */}
        <button
          type="button"
          onClick={onPublishClick}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white bg-[linear-gradient(180deg,#435260_0%,#0E1C29_100%)] shadow-[inset_0_4px_4px_rgba(32,46,60,0.70)]"
          aria-label="Open publish flow"
        >
          <Rocket className="w-4 h-4" />
        </button>
        <MobileGitIntegration
          onConfigure={onConfigureGithub}
          onSyncEnabled={onSyncEnabledGithub}
        />
      </div>
    </header>
  );
}

