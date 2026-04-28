"use client";

import {
  additionalMenuItems,
  settingsMenuConfig,
  signOutItem,
} from "@/components/Settings/menu-config";
import { SettingsDrawer } from "@/components/Settings/SettingsDrawer";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Separator } from "@/components/ui/separator";
import { Check, ChevronRight } from "lucide-react";
import { useState } from "react";
import { UserProfile } from "./types";
import { useWorkspaceStore } from "@/stores/workspace.store";

interface ProfileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: UserProfile;
  workspaceReady?: boolean;
  workspaceLoading?: boolean;
  workspaceError?: string | null;
  onSettingsClick?: () => void;
  onSignOut?: () => void;
  onCreateWorkspace?: () => void;
  onRetryWorkspaces?: () => Promise<boolean>;
}

export function ProfileDrawer({
  open,
  onOpenChange,
  user = {
    name: "User",
    email: "user@n0.app",
    initials: "U",
    workspaceName: null,
  },
  workspaceReady = true,
  workspaceLoading = false,
  workspaceError = null,
  onSettingsClick,
  onSignOut,
  onCreateWorkspace,
  onRetryWorkspaces,
}: ProfileDrawerProps) {
  const firstNameOnly = (value?: string | null) => {
    const raw = (value ?? "").trim();
    return raw ? raw.split(/\s+/)[0] : "User";
  };
  const workspaceLabel = (value?: string | null) => {
    const raw = (value ?? "").trim();
    const match = raw.match(/^(.+?)'s Workspace$/i);
    if (match?.[1]) {
      const firstName = match[1].trim().split(/\s+/)[0];
      return firstName ? `${firstName}'s Workspace` : raw;
    }
    return raw;
  };
  const resolveWorkspaceAvatarUrl = (workspace: unknown): string => {
    const record = (workspace ?? {}) as Record<string, unknown>;
    const value =
      record.avatarUrl ??
      record.avatar_url ??
      record.iconUrl ??
      record.icon_url;
    return typeof value === "string" ? value.trim() : "";
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [failedWorkspaceAvatars, setFailedWorkspaceAvatars] = useState<
    Record<string, string>
  >({});
  const { workspaces, currentWorkspaceId, setCurrentWorkspaceId } =
    useWorkspaceStore();

  const handleSettingsClick = () => {
    onOpenChange(false);
    setSettingsOpen(true);
  };

  const handleCreateWorkspace = () => {
    onOpenChange(false);
    onCreateWorkspace?.();
  };

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="max-h-[80vh] rounded-t-2xl">
          <DrawerTitle className="text-lg font-semibold text-[var(--n0-text-primary)] sr-only">
            Profile Drawer
          </DrawerTitle>
          <div className="px-4 pb-4 overflow-y-auto">
            {/* User Profile */}
            <div className="flex items-center gap-3 pb-4">
              <div className="w-12 h-12 rounded-full bg-[#435260] flex items-center justify-center text-white text-base font-medium">
                {user?.initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--n0-text-primary)] truncate">
                  {firstNameOnly(user?.name)}
                </p>
                <p className="text-xs text-[var(--n0-text-secondary)] truncate">{user.email}</p>
              </div>
            </div>

            <Separator className="bg-[#E5E7EB] mb-4" />

            {/* Workspaces Section */}
            <div className="mb-4">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase mb-2">
                Workspaces
              </h3>
              <div className="space-y-1">
                {!workspaceReady ? (
                  <div className="px-2 py-1.5 text-sm text-[var(--n0-text-secondary)]">
                    Restoring workspace...
                  </div>
                ) : workspaceLoading ? (
                  <div className="px-2 py-1.5 text-sm text-[var(--n0-text-secondary)]">
                    Loading workspaces...
                  </div>
                ) : workspaceError ? (
                  <div className="px-2 py-1.5 space-y-2">
                    <p className="text-sm text-[var(--n0-text-secondary)]">
                      Failed to load workspaces.
                    </p>
                    <button
                      onClick={() => void onRetryWorkspaces?.()}
                      className="text-xs font-medium text-[var(--n0-text-strong)] hover:underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : workspaces.length > 0 ? (
                  workspaces.map((workspace) => {
                    const avatarUrl = resolveWorkspaceAvatarUrl(workspace);
                    const isAvatarFailed =
                      Boolean(avatarUrl) &&
                      failedWorkspaceAvatars[workspace.id] === avatarUrl;

                    return (
                      <button
                        key={workspace.id}
                        onClick={() => setCurrentWorkspaceId(workspace.id)}
                        className="w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-left"
                      >
                        <div className="relative w-8 h-8 rounded bg-[#F2F7FF] flex items-center justify-center text-[var(--n0-text-subtle)] text-xs font-medium overflow-hidden">
                          {workspace.name?.charAt(0).toUpperCase()}
                          {avatarUrl && !isAvatarFailed ? (
                            <img
                              key={`${workspace.id}:${avatarUrl}`}
                              src={avatarUrl}
                              alt={`${workspace.name} avatar`}
                              className="absolute inset-0 h-full w-full object-cover"
                              loading="lazy"
                              onError={() => {
                                setFailedWorkspaceAvatars((prev) => ({
                                  ...prev,
                                  [workspace.id]: avatarUrl,
                                }));
                              }}
                            />
                          ) : null}
                        </div>
                        <span
                          className="flex-1 min-w-0 whitespace-normal break-words text-sm text-[var(--n0-text-subtle)]"
                          style={{ maxWidth: "25ch" }}
                          title={workspace.name}
                        >
                          {workspaceLabel(workspace.name)}
                        </span>
                        {workspace.id === currentWorkspaceId && (
                          <Check className="w-4 h-4 text-[blue] ml-auto" />
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-2 py-1.5 text-sm text-[var(--n0-text-secondary)]">
                    No workspaces yet.
                  </div>
                )}
                <button
                  onClick={handleCreateWorkspace}
                  disabled={workspaceLoading || !workspaceReady}
                  className="w-full flex justify-center items-center gap-2 px-2 py-2 rounded-lg bg-[#F2F7FF] hover:bg-[#E8F0FF] transition-colors text-left text-sm text-[var(--n0-text-subtle)] mt-1"
                >
                  <span className="text-base">+</span>
                  <span>Create New</span>
                </button>
              </div>
            </div>

            <Separator className="bg-[#E5E7EB] mb-4" />

            {/* Credits Section */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold text-[var(--n0-text-subtle)] uppercase">
                  Credits
                </h3>
                <button className="text-xs text-[var(--n0-text-strong)] flex items-center gap-1">
                  77.2 Left <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="w-full h-2 bg-[#EFF8FF] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3549de] rounded-full"
                  style={{ width: "77.2%" }}
                />
              </div>
              <p className="text-xs text-[var(--n0-text-secondary)] mt-2">
                Credit Renews on : 29th Sep 2025
              </p>
            </div>

            <Separator className="bg-[#E5E7EB] mb-4" />

            {/* Settings Section */}
            <div className="mb-4">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase mb-2">
                Settings
              </h3>
              <div className="space-y-1">
                {settingsMenuConfig[1].items.map((item) => (
                  <button
                    key={item?.id}
                    onClick={() => {
                      if (item?.id === "settings") {
                        handleSettingsClick();
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-left"
                  >
                    <item.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
                    <span className="text-sm text-[var(--n0-text-subtle)]">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <Separator className="bg-[#E5E7EB] mb-4" />

            {/* Additionals Section */}
            <div className="mb-4">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase mb-2">
                Additionals
              </h3>
              <div className="space-y-1">
                {additionalMenuItems?.map((item: any) => (
                  <button
                    key={item?.id}
                    className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-left"
                  >
                    <item.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
                    <span className="text-sm text-[var(--n0-text-subtle)]">
                      {item?.label}
                    </span>
                    {item?.id === "appearance" && (
                      <div className="ml-auto flex items-center gap-1">
                        <span className="text-xs text-[var(--n0-text-secondary)]">Light</span>
                        <ChevronRight className="w-3 h-3 text-[var(--n0-text-secondary)]" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <Separator className="bg-[#E5E7EB] mb-4" />

            {/* Sign Out */}
            <button
              onClick={() => {
                onSignOut?.();
                onOpenChange(false);
              }}
              className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors text-left"
            >
              <signOutItem.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
              <span className="text-sm text-[var(--n0-text-primary)]">
                {signOutItem?.label}
              </span>
            </button>
          </div>
        </DrawerContent>
      </Drawer>
      <SettingsDrawer
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        hasProjectContext={false}
        closeProfileDrawer={() => {
          onOpenChange(false);
          setSettingsOpen(false);
        }}
        onBackToProfile={() => {
          setSettingsOpen(false);
          onOpenChange(true);
        }}
      />
    </>
  );
}

