"use client";

import { useState } from "react";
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
  workspaceListMode?: "all" | "selected-only";
}

export function SettingsSidebar({
  selectedItemId,
  selectedWorkspace,
  onItemSelect,
  onWorkspaceSelect,
  allowProjectKnowledge = false,
  workspaceListMode = "all",
}: SettingsSidebarProps) {
  const sidebarIconColorClass = "text-[#656A6F]";
  const pathname = usePathname();
  const { workspaces, currentWorkspaceId, setCurrentWorkspaceId } = useWorkspaceStore();
  const userId = useUserStore((state) => state.userId);
  const [failedWorkspaceAvatars, setFailedWorkspaceAvatars] = useState<
    Record<string, string>
  >({});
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

  return (
    <div className="relative w-[230px] border-r border-[var(--n0-border-secondary)] bg-white flex-shrink-0 h-full overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
      <div className="pointer-events-none sticky top-0 z-10 h-4 bg-white" />
      <div className="py-[20px] px-[14px] space-y-5 min-h-full">
        {/* PROJECTS Section */}
        {settingsSidebarConfig
          .filter((section) => section.id === "projects")
          .map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", sidebarIconColorClass)} />
                      <span className="text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[#E5E7EB]" />

        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                      : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                  )}
                >
                  <div
                    className="relative h-6 w-6 rounded-md flex items-center justify-center text-white text-xs font-medium flex-shrink-0 overflow-hidden"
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
                    {workspace.name}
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
                      "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                      isSelected
                        ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                        : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                    )}
                    >
                    <item.icon className={cn("w-4 h-4", sidebarIconColorClass)} />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* ACCOUNT Section */}
        {settingsSidebarConfig
          .filter((section) => section.id === "account")
          .map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", sidebarIconColorClass)} />
                      <span className="text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

        <Separator className="bg-[#E5E7EB]" />

        {/* KNOWLEDGE BASE Section */}
        {settingsSidebarConfig
          .filter((section) => section.id === "knowledge-base")
          .map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--n0-text-secondary)] uppercase px-2">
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
                        "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                        isSelected
                          ? "bg-[var(--n0-bg-hover)] text-[var(--n0-text-primary)]"
                          : "text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
                      )}
                    >
                      <item.icon className={cn("w-4 h-4", sidebarIconColorClass)} />
                      <span className="text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
      <div className="pointer-events-none sticky bottom-0 z-10 h-4 bg-white" />
    </div>
  );
}

