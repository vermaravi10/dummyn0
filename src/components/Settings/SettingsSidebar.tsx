"use client";

import { useEffect, useRef, useState } from "react";
import { SettingsMenuItemId, settingsSidebarConfig } from "./menu-config";
import { Workspace } from "@/components/Workspace/types";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";
import { useWorkspaceStore } from "@/stores/workspace.store";
import { useUserStore } from "@/stores/user.store";
import { toWorkspaceUiModel } from "@/components/Workspace/workspace-utils";
import { usePathname } from "next/navigation";

interface SettingsSidebarProps {
  selectedItemId?: SettingsMenuItemId | "workspace";
  selectedWorkspace?: Workspace;
  onItemSelect: (itemId: SettingsMenuItemId) => void;
  onWorkspaceSelect: (workspace: Workspace | undefined) => void;
  allowProjectKnowledge?: boolean;
  hasProjectContext?: boolean;
  workspaceListMode?: "all" | "selected-only";
}

const formatWorkspaceLabel = (name?: string) => {
  const raw = (name ?? "").trim();
  if (!raw) return "";
  const possessiveWorkspaceMatch = raw.match(/^(.+?)'s Workspace$/i);
  if (possessiveWorkspaceMatch?.[1]) {
    const firstName = possessiveWorkspaceMatch[1].trim().split(/\s+/)[0];
    return firstName ? `${firstName}'s Workspace` : raw;
  }
  return raw;
};

export function SettingsSidebar({
  selectedItemId,
  selectedWorkspace,
  onItemSelect,
  onWorkspaceSelect,
  allowProjectKnowledge = false,
  hasProjectContext = true,
  workspaceListMode = "all",

}: SettingsSidebarProps) {
  const sidebarIconColorClass = "text-[var(--n0-text-secondary)]";
  const pathname = usePathname();
  const { workspaces, currentWorkspaceId, setCurrentWorkspaceId } = useWorkspaceStore();
  const userId = useUserStore((state) => state.userId);
  const [failedWorkspaceAvatars, setFailedWorkspaceAvatars] = useState<
    Record<string, string>
  >({});
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const workspaceList: Workspace[] = workspaces.map((workspace, index) =>
    toWorkspaceUiModel(workspace, index, userId)
  );
  const isProjectRoute = pathname?.startsWith("/project/");
  const effectiveWorkspaceListMode =
    isProjectRoute ? "selected-only" : workspaceListMode;
  const selectedWorkspaceId = selectedWorkspace?.id ?? currentWorkspaceId ?? null;
  const visibleWorkspaceList =
    effectiveWorkspaceListMode === "selected-only"
      ? workspaceList.filter((workspace) => workspace.id === selectedWorkspaceId)
      : workspaceList;

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    setIsScrolling(true);
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 500);
  };

  return (
    <div
      onScroll={handleScroll}
      className={cn(
        "settings-scrollbar relative w-[230px] border-r border-[var(--n0-border-primary)] bg-[var(--n0-white)] flex-shrink-0 h-full overflow-y-auto",
        isScrolling && "is-scrolling"
      )}
    >
      <div className="pointer-events-none sticky top-0 z-10 h-4 bg-[var(--n0-white)]" />
      <div className="py-6 px-[18px] space-y-[14px] min-h-full">
        {/* PROJECTS Section */}
        {hasProjectContext &&
          settingsSidebarConfig
            .filter((section) => section.id === "projects")
            .map((section) => (
              <div key={section.id} className="space-y-2">
                <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                  {section.title}
                </h3>
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const isSelected = selectedItemId === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onItemSelect(item.id as SettingsMenuItemId)}
                        className={cn(
                          "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                          isSelected
                            ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                            : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                        )}
                      >
                        <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : sidebarIconColorClass)} />
                        <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

        {hasProjectContext && <Separator className="bg-[var(--n0-border-primary)]" />}

        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
            WORKSPACES
          </h3>
          <div className="space-y-1">
            {/* Dynamic Workspace Items */}
            {visibleWorkspaceList.length > 0 ? (
              visibleWorkspaceList.map((workspace) => {
                const isSelected =
                  selectedItemId === "workspace" &&
                  selectedWorkspace?.id === workspace.id;
                const avatarUrl = workspace.iconUrl ?? "";
                const isAvatarFailed =
                  Boolean(avatarUrl) &&
                  failedWorkspaceAvatars[workspace.id] === avatarUrl;
                return (
                  <button
                    key={workspace.id}
                    onClick={() => {
                      setCurrentWorkspaceId(workspace.id);
                      onWorkspaceSelect(workspace);
                    }}
                    className={cn(
                      "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                      isSelected
                        ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                        : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                    )}
                  >
                    <div
                      className="relative h-6 w-6 rounded-full flex items-center justify-center text-white text-xs font-medium flex-shrink-0 overflow-hidden"
                      style={{ backgroundColor: workspace.iconColor }}
                    >
                      {workspace.icon}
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
                      className="flex-1 min-w-0 whitespace-normal break-words text-sm font-medium"
                      style={{ maxWidth: "25ch" }}
                      title={workspace.name}
                    >
                      {formatWorkspaceLabel(workspace.name)}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="px-2 py-1.5 text-sm text-[var(--n0-text-secondary)]">
                No workspaces yet.
              </div>
            )}

            {/* Menu Items from Config */}
            {settingsSidebarConfig
              .find((section) => section.id === "workspaces")
              ?.items.map((item) => {
                const isSelected = selectedItemId === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => onItemSelect(item.id as SettingsMenuItemId)}
                    className={cn(
                      "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                      isSelected
                        ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                        : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                    )}
                  >
                    <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : sidebarIconColorClass)} />
                    <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <Separator className="bg-[var(--n0-border-primary)]" />

        {/* ACCOUNT Section */}
        {settingsSidebarConfig
          .filter((section) => section.id === "account")
          .map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                {section.title}
              </h3>
              <div className="space-y-1">
                {section.items.map((item) => {
                  const isSelected = selectedItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() =>
                        onItemSelect(item.id as SettingsMenuItemId)
                      }
                      className={cn(
                        "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : sidebarIconColorClass)} />
                      <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[var(--n0-border-primary)]" />

        {/* KNOWLEDGE BASE Section */}
        {settingsSidebarConfig
          .filter((section) => section.id === "knowledge-base")
          .map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="px-2 text-[12px] font-medium leading-[1.25] tracking-[0.0625rem] uppercase text-[hsl(var(--color-icon-n0-color-icon-primary))]">
                {section.title}
              </h3>
              <div className="space-y-1">
                {section.items
                  .filter((item) =>
                    item.id === "project-knowledge" ? allowProjectKnowledge : true
                  )
                  .map((item) => {
                    const isSelected = selectedItemId === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onItemSelect(item.id as SettingsMenuItemId)}
                        className={cn(
                          "w-full min-w-0 flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                          isSelected
                            ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                            : "text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
                        )}
                      >
                        <item.icon className={cn("w-4 h-4", isSelected ? "text-[var(--n0-text-primary)]" : sidebarIconColorClass)} />
                        <span className="flex-1 min-w-0 truncate whitespace-nowrap text-sm font-medium">{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
      </div>
      <div className="pointer-events-none sticky bottom-0 z-10 h-4 bg-[var(--n0-white)]" />
    </div>
  );
}



