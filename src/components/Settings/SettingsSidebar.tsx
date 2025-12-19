"use client";

import { SettingsMenuItemId, settingsSidebarConfig } from "./menu-config";
import { Workspace } from "@/components/Workspace/types";
import { cn } from "@/lib/utils";
import { mockWorkspaces } from "@/components/Workspace/mock-data";
import { Separator } from "@/components/ui/separator";

interface SettingsSidebarProps {
  selectedItemId?: SettingsMenuItemId | "workspace";
  selectedWorkspace?: Workspace;
  onItemSelect: (itemId: SettingsMenuItemId) => void;
  onWorkspaceSelect: (workspace: Workspace | undefined) => void;
}

export function SettingsSidebar({
  selectedItemId,
  selectedWorkspace,
  onItemSelect,
  onWorkspaceSelect,
}: SettingsSidebarProps) {
  const workspaces = mockWorkspaces;

  return (
    <div className="w-64 border-r border-[#E5E7EB] bg-white flex-shrink-0">
      <div className="p-4 space-y-6">
        {/* WORKSPACES Section */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-[#6A6E72] uppercase px-2">
            WORKSPACES
          </h3>
          <div className="space-y-1">
            {/* Dynamic Workspace Items */}
            {workspaces?.map((workspace) => {
              const isSelected =
                selectedItemId === "workspace" &&
                selectedWorkspace?.id === workspace.id;
              return (
                <button
                  key={workspace.id}
                  onClick={() => onWorkspaceSelect(workspace)}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-2 rounded-lg transition-colors text-left",
                    isSelected
                      ? "bg-[#F4F6F9] text-[#192028]"
                      : "text-[#192028] hover:bg-[#F4F6F9]"
                  )}
                >
                  <div
                    className="w-4 h-4 rounded flex items-center justify-center text-white text-[10px] font-medium flex-shrink-0"
                    style={{ backgroundColor: workspace.iconColor }}
                  >
                    {workspace.icon}
                  </div>
                  <span className="text-sm font-medium">{workspace.name}</span>
                </button>
              );
            })}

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
                        ? "bg-[#F4F6F9] text-[#192028]"
                        : "text-[#192028] hover:bg-[#F4F6F9]"
                    )}
                  >
                    <item.icon className="w-4 h-4" />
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
              <h3 className="text-xs font-semibold text-[#6A6E72] uppercase px-2">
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
                          ? "bg-[#F4F6F9] text-[#192028]"
                          : "text-[#192028] hover:bg-[#F4F6F9]"
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="text-sm font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
