"use client";

import {
  additionalMenuItems,
  settingsMenuConfig,
  signOutItem,
} from "@/components/Settings/menu-config";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Check, ChevronDown, ChevronRight, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { UserProfile } from "./types";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { Button } from "../ui/button";

interface ProfileDropdownProps {
  user?: UserProfile;
  workspaceReady?: boolean;
  workspaceLoading?: boolean;
  workspaceError?: string | null;
  onSettingsClick?: () => void;
  onSignOut?: () => void;
  onCreateWorkspace?: () => void;
  onRetryWorkspaces?: () => Promise<boolean>;
  /** When true, trigger shows only the avatar (no "User's N-Zero" label). */
  iconOnly?: boolean;
}

export function ProfileDropdown({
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
  iconOnly = false,
}: ProfileDropdownProps) {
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
  const [open, setOpen] = useState(false);
  const [appearance, setAppearance] = useState<"light" | "dark">("light");
  const [failedWorkspaceAvatars, setFailedWorkspaceAvatars] = useState<
    Record<string, string>
  >({});
  const { workspaces, currentWorkspaceId, setCurrentWorkspaceId } =
    useWorkspaceStore();

  const handleSettingsClick = () => {
    setOpen(false);
    onSettingsClick?.();
  };

  const handleCreateWorkspace = () => {
    setOpen(false);
    onCreateWorkspace?.();
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "dark" || current === "light") {
      setAppearance(current);
    }
  }, []);

  const handleAppearanceChange = (value: "light" | "dark") => {
    setAppearance(value);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", value);
    }
  };

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--n0-bg-hover)] transition-colors"
          aria-label="Open profile menu"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#08061B] flex items-center justify-center text-white text-sm font-medium">
            {user?.initials}
          </div>
          {!iconOnly && (
            <span className="hidden md:block max-w-[180px] truncate text-sm font-medium text-[var(--n0-text-primary)]">
              {`${user?.name?.split(" ")[0] || "User"}'s N-zero`}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="!z-[2000] flex w-[320px] max-w-[320px] max-h-[calc(100vh-100px)] flex-col gap-3 rounded-[8px] bg-white py-3 !border-0 !shadow-[0_4px_40px_rgba(51,51,51,0.15)]"
      >
        {/* User Profile */}
        <div className="px-4 ">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#435260] flex items-center justify-center text-white text-base font-medium">
              {user?.initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[var(--n0-text-primary)] truncate">
                {firstNameOnly(user?.name)}
              </p>
              <p className="text-xs text-[var(--n0-text-secondary)] truncate">
                {user.email}
              </p>
            </div>
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Workspaces Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="px-0 py-1 text-xs font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[var(--n0-text-secondary)]">
            Workspaces
          </DropdownMenuLabel>
          <div className="space-y-1 gap-2 mt-2">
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
                    className="w-full min-w-0 h-[34px] flex items-center gap-2 px-2 rounded-[8px] hover:bg-[var(--n0-bg-hover)] transition-colors text-left"
                  >
                    <div className="relative w-6 h-6 rounded-full bg-[#F2F7FF] flex items-center justify-center text-[var(--n0-text-subtle)] text-xs font-medium overflow-hidden">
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
                      className="flex-1 min-w-0 whitespace-normal break-words text-sm font-medium text-[var(--n0-text-primary)] leading-[1.25]"
                      style={{ maxWidth: "22ch" }}
                      title={workspace.name}
                    >
                      {workspaceLabel(workspace.name)}
                    </span>
                    {workspace.id === currentWorkspaceId && (
                      <Check className="w-4 h-4 text-[hsl(var(--color-states-active-n0-color-active))] ml-auto" />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-2 py-1.5 text-sm text-[var(--n0-text-secondary)]">
                No workspaces yet.
              </div>
            )}
            <Button
              variant="tertiary"
              onClick={handleCreateWorkspace}
              disabled={workspaceLoading || !workspaceReady}
              className="w-full h-[34px] flex justify-center items-center gap-2 px-3 rounded-[999px] bg-[var(--n0-bg-hover)] transition-colors text-sm font-medium leading-[1.25] text-[var(--n0-text-primary)] hover:bg-[#E8F0FF]"
            >
              <Plus className="w-[18px] h-[18px]" />
              <span>Create New</span>
            </Button>
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Credits Section */}
        <div className="px-4 py-1">
          <div className="mb-3 flex items-center justify-between">
            <DropdownMenuLabel className="px-0 py-0 text-sm font-semibold text-[hsl(var(--color-text-n0-color-text-primary))]">
              Credits
            </DropdownMenuLabel>
            <button className="flex items-center gap-1 text-sm font-semibold text-[hsl(var(--color-text-n0-color-text-primary))]">
              77.2 Left <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[hsl(var(--palette-blue-blue-0))]">
            <div className="flex h-full w-[77.2%] overflow-hidden rounded-full gap-0.5">
              <div className="h-full w-[88%] bg-[hsl(var(--palette-blue-blue-600))]" />
              <div className="h-full w-[12%] bg-[hsl(var(--palette-blue-blue-400))]" />
            </div>
          </div>
          <p className="mt-3 text-sm text-[hsl(var(--color-text-n0-color-text-secondary))]">
            Credit Renews on : 29th Sep 2025
          </p>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Settings Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-0 py-1">
            Settings
          </DropdownMenuLabel>
          <div className="space-y-1 mt-2">
            {settingsMenuConfig[1]?.items?.map((item: any) => (
              <DropdownMenuItem
                key={item?.id}
                onClick={() => {
                  if (item?.id === "settings") {
                    handleSettingsClick();
                  }
                }}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer focus:bg-[#F2F7FF]"
              >
                <item.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
                <span className="text-sm text-[var(--n0-text-subtle)]">
                  {item?.label}
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Additionals Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-0 py-1">
            Additionals
          </DropdownMenuLabel>
          <div className="space-y-1 mt-2">
            {additionalMenuItems?.map((item: any) =>
              item?.id === "appearance" ? (
                <div
                  key={item?.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
                >
                  <item.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
                  <span className="text-sm text-[var(--n0-text-subtle)]">
                    {item?.label}
                  </span>
                  <div className="relative ml-auto">
                    <select
                      aria-label="Appearance"
                      value={appearance}
                      onChange={(e) =>
                        handleAppearanceChange(
                          e.target.value as "light" | "dark",
                        )
                      }
                      className="h-[34px] min-w-[106px] appearance-none rounded-xl border border-[var(--n0-border-primary)] bg-[var(--n0-white)] px-3 pr-9 text-sm font-medium text-[var(--n0-text-primary)] outline-none focus:border-[var(--n0-input-border-active)]"
                    >
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--n0-text-primary)]" />
                  </div>
                </div>
              ) : (
                <DropdownMenuItem
                  key={item?.id}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer focus:bg-[#F2F7FF]"
                >
                  <item.icon className="w-4 h-4 text-[var(--n0-text-primary)]" />
                  <span className="text-sm text-[var(--n0-text-subtle)]">
                    {item?.label}
                  </span>
                </DropdownMenuItem>
              ),
            )}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Sign Out */}
        <div className="px-4 ">
          <DropdownMenuItem
            onClick={onSignOut}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer focus:bg-[var(--n0-bg-hover)] text-[var(--n0-text-subtle)]"
          >
            <signOutItem.icon className="w-4 h-4" />
            <span className="text-sm">{signOutItem?.label}</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
