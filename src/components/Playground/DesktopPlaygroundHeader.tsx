"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { mockUserProfile } from "@/components/Workspace/mock-data";
import { cn } from "@/lib/utils";
import { useCodeStore } from "@/stores/code-store";
import { usePlaygroundStore } from "@/stores/playground-store";
import {
  ChevronDown,
  Code2,
  ExternalLink,
  Eye,
  History,
  MonitorSmartphone,
  PanelLeft,
  RefreshCw,
  Share2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Project } from "./types";

interface DesktopPlaygroundHeaderProps {
  project: Project;
}
const user = mockUserProfile;

export function DesktopPlaygroundHeader({
  project,
}: DesktopPlaygroundHeaderProps) {
  const {
    desktopContentView,
    setDesktopContentView,
    isChatSidebarOpen,
    toggleChatSidebar,
  } = usePlaygroundStore();
  const { filesystem } = useCodeStore();

  // Check if filesystem is empty
  const isFilesystemEmpty =
    !filesystem || (filesystem.children && filesystem.children.size === 0);

  return (
    <header
      className="h-14 flex-shrink-0 border-b border-[#E3ECF5] px-4 grid grid-cols-[1fr_auto_1fr] items-center"
      style={{ backgroundColor: "#F7F9FF" }}
    >
      {/* Left Section */}
      <div className="flex items-center gap-2 justify-self-start">
        {/* Logo */}
        <Link href="/" className="flex items-center">
          <Image
            src="/assets/YottaLogo.svg"
            width={40}
            height={26}
            alt="N0 Logo"
            className="h-6 w-auto"
          />
        </Link>

        {/* Slash Separator */}
        <span className="text-[#E3ECF5] text-lg font-light select-none">/</span>

        {/* User Avatar */}
        <div className="w-6 h-6 rounded-md bg-[#D4A574] flex items-center justify-center text-white text-xs font-medium">
          J
        </div>

        {/* Slash Separator */}
        <span className="text-[#E3ECF5] text-lg font-light select-none">/</span>

        {/* Project Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg hover:bg-[#F4F6F9] transition-colors text-sm font-medium text-[#192028] max-w-[200px]">
              <span className="truncate">{project.name}</span>
              <ChevronDown className="w-4 h-4 flex-shrink-0 text-[#6A6E72]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem>
              <span className="truncate">{project.name}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* History Button */}
        <button className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors">
          <History className="w-4 h-4" />
        </button>

        {/* Panel Toggle */}
        <button
          onClick={toggleChatSidebar}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6A6E72] hover:bg-[#F4F6F9] hover:text-[#192028] transition-colors"
          aria-label={isChatSidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <PanelLeft
            className={cn("w-4 h-4", isChatSidebarOpen && "rotate-180")}
          />
        </button>
      </div>

      {/* Center Section - View Toggle + Page Selection */}
      <div className="flex items-center gap-3 justify-start">
        {/* Preview/Code Switch Toggle */}
        <div className="flex items-center h-9 bg-[#F4F6F9] ml-6 rounded-lg p-1">
          <button
            onClick={() => setDesktopContentView("preview")}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all",
              desktopContentView === "preview"
                ? "bg-white shadow-sm text-[#192028]"
                : "text-[#6A6E72] hover:text-[#192028]"
            )}
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => !isFilesystemEmpty && setDesktopContentView("code")}
            disabled={isFilesystemEmpty}
            title={
              isFilesystemEmpty ? "Restricted: No code files available" : "Code"
            }
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all relative",
              desktopContentView === "code"
                ? "bg-white shadow-sm text-[#192028]"
                : "text-[#6A6E72] hover:text-[#192028]",
              isFilesystemEmpty &&
                "opacity-50 cursor-not-allowed hover:text-[#6A6E72]"
            )}
          >
            <Code2 className="w-4 h-4" />
          </button>
        </div>

        {/* Page Selection Group */}
        <div className="flex items-center gap-1 ml-10 bg-[#F4F6F9]  rounded-lg px-2 py-1">
          {/* Page Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-1.5 px-2 py-1 rounded-md text-sm font-medium text-[#192028] hover:bg-white/50 transition-colors">
                <span>Home</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#6A6E72]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              <DropdownMenuItem>
                <span>Home</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <span>Dashboard</span>
              </DropdownMenuItem>
              <DropdownMenuItem>
                <span>Settings</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Vertical Separator */}
          <div className="h-5 w-px bg-[#E3ECF5]" />

          {/* Refresh Button */}
          <button className="w-7 h-7 flex items-center justify-center rounded-md text-[#6A6E72] hover:bg-white/50 hover:text-[#192028] transition-colors">
            <RefreshCw className="w-4 h-4" />
          </button>

          {/* URL Path */}
          <div className="flex items-center justify-between gap-1.5 text-sm min-w-[80px] w-32 md:w-40 lg:w-48 text-[#6A6E72] px-2">
            <span className="truncate">/home</span>
            <ExternalLink className="w-3.5 h-3.5 flex-shrink-0 text-[#6A6E72] hover:text-[#192028] transition-colors cursor-pointer" />
          </div>

          {/* Desktop/Mobile Toggle */}
          <div className="flex items-center border-l border-[#E3ECF5] pl-2 ml-1">
            <button className="w-7 h-7 flex items-center justify-center rounded-md text-[#192028] hover:bg-white/50 transition-colors">
              <MonitorSmartphone className="w-4 h-4 text-[#6A6E72]" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-2 justify-self-end">
        {/* Share Button */}
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-[#6A6E72] hover:text-[#192028]"
        >
          <Share2 className="w-4 h-4" />
        </Button>

        {/* Publish Button */}
        <Button variant="primary" size="sm" className="h-8 px-4">
          Publish
        </Button>

        {/* Profile Menu */}
        <div className="w-8 h-8 rounded-[8px] bg-[#435260] flex items-center justify-center text-white text-sm font-medium">
          {user?.initials || "U"}
        </div>
      </div>
    </header>
  );
}
