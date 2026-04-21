"use client";

import { useState, useEffect } from "react";
import { ProfileDropdown } from "./ProfileDropdown";
import { ProfileDrawer } from "./ProfileDrawer";
import { UserProfile } from "./types";

interface ProfileMenuProps {
  user?: UserProfile;
  workspaceReady?: boolean;
  workspaceLoading?: boolean;
  workspaceError?: string | null;
  onSettingsClick?: () => void;
  onSignOut?: () => void;
  onCreateWorkspace?: () => void;
  onRetryWorkspaces?: () => Promise<boolean>;
  /** When true, only the avatar/initials icon is shown (no label). Default false. */
  iconOnly?: boolean;
}

export function ProfileMenu({
  user,
  workspaceReady = true,
  workspaceLoading = false,
  workspaceError = null,
  onSettingsClick,
  onSignOut,
  onCreateWorkspace,
  onRetryWorkspaces,
  iconOnly = false,
}: ProfileMenuProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);

    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const handleSettingsClick = () => {
    if (isMobile) {
      setDrawerOpen(false);
    }
    onSettingsClick?.();
  };

  if (isMobile) {
    return (
      <>
        <button
          type="button"
          // onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors"
          aria-label="Open profile menu"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#435260] flex items-center justify-center text-white text-sm font-medium">
            {user?.initials || "U"}
          </div>
        </button>
        <ProfileDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          user={user}
          workspaceReady={workspaceReady}
          workspaceLoading={workspaceLoading}
          workspaceError={workspaceError}
          onSettingsClick={handleSettingsClick}
          onSignOut={onSignOut}
          onCreateWorkspace={onCreateWorkspace}
          onRetryWorkspaces={onRetryWorkspaces}
        />
      </>
    );
  }

  return (
    <ProfileDropdown
      user={user}
      workspaceReady={workspaceReady}
      workspaceLoading={workspaceLoading}
      workspaceError={workspaceError}
      onSettingsClick={handleSettingsClick}
      onSignOut={onSignOut}
      onCreateWorkspace={onCreateWorkspace}
      onRetryWorkspaces={onRetryWorkspaces}
      iconOnly={iconOnly}
    />
  );
}
