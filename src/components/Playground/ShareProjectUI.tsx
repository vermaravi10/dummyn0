"use client";

import { useState } from "react";
import { ChevronLeft, Share2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { ShareProjectPanel } from "@/components/Share/ShareProjectPanel";

export function DesktopShareProject() {
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)] transition-colors"
          aria-label="Share project"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={12}
        className="z-[1300] w-[390px] rounded-2xl border-0 bg-transparent p-0 shadow-none"
      >
        <ShareProjectPanel onClose={() => setOpen(false)} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MobileShareProject() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)] transition-colors"
        aria-label="Share project"
      >
        <Share2 className="w-5 h-5" />
      </button>

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[88vh] rounded-t-3xl border border-[var(--n0-border-primary)] bg-white p-0">
          <div className="mx-auto mt-2 h-1.5 w-16 rounded-full bg-[#E5E7EB]" />
          <div className="mt-2 flex items-center border-b border-[var(--n0-border-tertiary)] px-4 pb-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 rounded-lg p-1 text-[var(--n0-text-primary)]"
              aria-label="Back"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="text-sm">Back</span>
            </button>
            <p className="-ml-[68px] flex-1 text-center text-[26px] font-semibold text-[var(--n0-text-primary)]">
              Share Project
            </p>
            <span className="w-[68px]" aria-hidden />
          </div>
          <div className="overflow-y-auto p-3 pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)]">
            <ShareProjectPanel onClose={() => setOpen(false)} compact />
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

