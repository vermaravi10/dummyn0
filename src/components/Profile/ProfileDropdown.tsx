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
import { mockUserProfile } from "@/components/Workspace/mock-data";
import { Check, ChevronRight } from "lucide-react";
import { useState } from "react";
import { UserProfile } from "./types";

interface ProfileDropdownProps {
  user?: UserProfile;
  onSettingsClick?: () => void;
  onSignOut?: () => void;
  onCreateWorkspace?: () => void;
}

export function ProfileDropdown({
  user = mockUserProfile,
  onSettingsClick,
  onSignOut,
  onCreateWorkspace,
}: ProfileDropdownProps) {
  const [open, setOpen] = useState(false);

  const handleSettingsClick = () => {
    setOpen(false);
    onSettingsClick?.();
  };

  const handleCreateWorkspace = () => {
    setOpen(false);
    onCreateWorkspace?.();
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors"
          aria-label="Open profile menu"
        >
          <div className="w-8 h-8 rounded-[8px] bg-[#08061B] flex items-center justify-center text-white text-sm font-medium">
            {user?.initials}
          </div>
          <span className="hidden md:block text-sm font-medium text-[#192028]">
            {user?.name?.split(" ")[0]}'s N-Zero
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="flex  flex-col  py-[12px] gap-3 w-70  bg-white border border-[#E3ECF5] rounded-lg shadow-lg"
      >
        {/* User Profile */}
        <div className="px-4 ">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#435260] flex items-center justify-center text-white text-base font-medium">
              {user?.initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-[#192028] truncate">
                {user?.name}
              </p>
              <p className="text-xs text-[#6A6E72] truncate">{user.email}</p>
            </div>
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Workspaces Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="text-xs font-semibold text-[#6A6E72] uppercase px-0 py-1">
            Workspaces
          </DropdownMenuLabel>
          <div className="space-y-1 gap-2 mt-2">
            <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors text-left">
              <div className="w-6 h-6 rounded bg-[#F2F7FF] flex items-center justify-center text-[#48566A] text-xs font-medium">
                Y
              </div>
              <span className="text-sm text-[#48566A]">Yotta</span>
              <Check className="w-4 h-4 text-[blue] ml-auto" />
            </button>
            <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors text-left">
              <div className="w-6 h-6 rounded bg-[#F2F7FF] flex items-center justify-center text-[#48566A] text-xs font-medium">
                Z
              </div>
              <span className="text-sm text-[#48566A]">Zeta</span>
            </button>
            <button
              onClick={handleCreateWorkspace}
              className="w-full flex justify-center items-center gap-3 p-2 rounded-[8px] bg-[#F2F7FF] transition-colors text-sm text-[#48566A] hover:bg-[#E8F0FF]"
            >
              <span className="text-base">+</span>
              <span>Create New</span>
            </button>
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Credits Section */}
        <div className="px-4 py-1">
          <div className="flex items-center justify-between mb-2">
            <DropdownMenuLabel className="text-xs font-bold text-[#48566A]  px-0 py-0">
              Credits
            </DropdownMenuLabel>
            <button className="text-xs text-[#435260] flex font-semibold items-center gap-1">
              77.2 Left <ChevronRight className="w-3 h-3 " />
            </button>
          </div>
          <div className="w-full h-2 bg-[#EFF8FF] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#3549de] rounded-full"
              style={{ width: "77.2%" }}
            />
          </div>
          <p className="text-[10px] text-[#6A6E72] mt-2 text- font-semibold">
            Credit Renews on : 29th Sep 2025
          </p>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Settings Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="text-xs font-semibold text-[#6A6E72] uppercase px-0 py-1">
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
                <item.icon className="w-4 h-4 text-[#192028]" />
                <span className="text-sm text-[#48566A]">{item?.label}</span>
              </DropdownMenuItem>
            ))}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Additionals Section */}
        <div className="px-4 ">
          <DropdownMenuLabel className="text-xs font-semibold text-[#6A6E72] uppercase px-0 py-1">
            Additionals
          </DropdownMenuLabel>
          <div className="space-y-1 mt-2">
            {additionalMenuItems?.map((item: any) => (
              <DropdownMenuItem
                key={item?.id}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer focus:bg-[#F2F7FF]"
              >
                <item.icon className="w-4 h-4 text-[#192028]" />
                <span className="text-sm text-[#48566A]">{item?.label}</span>
                {item?.id === "appearance" && (
                  <div className="ml-auto flex items-center gap-1">
                    <span className="text-xs text-[#6A6E72]">Light</span>
                    <ChevronRight className="w-3 h-3 text-[#6A6E72]" />
                  </div>
                )}
              </DropdownMenuItem>
            ))}
          </div>
        </div>

        <Separator className="bg-[#E5E7EB]" />

        {/* Sign Out */}
        <div className="px-4 ">
          <DropdownMenuItem
            onClick={onSignOut}
            className="flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer focus:bg-[#F4F6F9] text-[#48566A]"
          >
            <signOutItem.icon className="w-4 h-4" />
            <span className="text-sm">{signOutItem?.label}</span>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
