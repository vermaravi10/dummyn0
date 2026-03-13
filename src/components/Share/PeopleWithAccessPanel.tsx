"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { notify } from "@/lib/notify";
import { msg } from "@/lib/constants/messages";
import { ChevronDown, ChevronLeft, CircleHelp, X } from "lucide-react";
import { RemoveUserAccessDialog } from "./RemoveUserAccessDialog";
import type { AccessPerson, AccessRole } from "./types";

interface PeopleWithAccessPanelProps {
  people: AccessPerson[];
  onBack: () => void;
  onClose?: () => void;
  onCopyLink: () => void;
  compact?: boolean;
}

const roleOptions: AccessRole[] = ["View", "Edit", "Admin", "Owner"];

export function PeopleWithAccessPanel({
  people,
  onBack,
  onClose,
  onCopyLink,
  compact = false,
}: PeopleWithAccessPanelProps) {
  const [items, setItems] = useState<AccessPerson[]>(people);
  const [removeTargetId, setRemoveTargetId] = useState<string | null>(null);

  const removeTarget = items.find((item) => item.id === removeTargetId) ?? null;

  const handleRoleChange = (id: string, role: AccessRole) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, role } : item))
    );
  };

  const handleRemove = () => {
    if (!removeTarget) return;
    setItems((prev) => prev.filter((item) => item.id !== removeTarget.id));
    setRemoveTargetId(null);
    notify.success(msg("share.remove.one.success"));
  };

  return (
    <div
      className={
        compact
          ? "w-full overflow-hidden rounded-2xl border border-[#E3ECF5] bg-white"
          : "w-full rounded-2xl border border-[#E3ECF5] bg-white p-4 shadow-[0_18px_38px_rgba(15,23,42,0.14)]"
      }
    >
      {compact ? (
          <div className="flex items-center justify-between border-b border-[#E6EEF7] px-4 py-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-full p-1 text-[#192028] hover:bg-[#F4F6F9]"
              aria-label="Back to share panel"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-lg leading-none font-semibold text-[#192028]">
              People with Access
            </p>
            <button
              type="button"
              onClick={() => onClose?.()}
              className="rounded-full p-1 text-[#6A6E72] hover:bg-[#F4F6F9]"
              aria-label="Close people with access panel"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        ) : (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="rounded-full p-1 text-[#192028] hover:bg-[#F4F6F9]"
            aria-label="Back to share panel"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <p className="text-md leading-none font-semibold text-[#192028]">
            People with Access
          </p>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-full p-1 text-[#6A6E72] hover:bg-[#F4F6F9]"
            aria-label="Close people with access panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div
        className={
          compact
            ? "max-h-[360px] space-y-2 overflow-y-auto px-3 py-3 pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D9E2EC]"
            : "mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D9E2EC]"
        }
      >
        {items.map((item) => (
          <div key={item.id} className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                style={{ backgroundColor: item.color }}
              >
                {item.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#192028]">{item.name}</p>
                <p className="truncate text-xs text-[#6A6E72]">{item.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {item.role === "Owner" ? (
                <CircleHelp className="h-3.5 w-3.5 text-[#9AA0A6]" />
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="h-8 min-w-[84px] rounded-lg border border-[#E5E7EB] bg-white px-2 text-sm text-[#192028] inline-flex items-center justify-between gap-2"
                  >
                    {item.role}
                    <ChevronDown className="h-4 w-4 text-[#6A6E72]" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="z-[1400] min-w-[120px]">
                  {roleOptions.map((role) => (
                    <DropdownMenuItem
                      key={role}
                      disabled={item.role === "Owner" && role !== "Owner"}
                      onSelect={() => handleRoleChange(item.id, role)}
                    >
                      {role}
                    </DropdownMenuItem>
                  ))}
                  {item.role !== "Owner" ? (
                    <DropdownMenuItem
                      className="text-[#D32822] focus:text-[#D32822]"
                      onSelect={() => setRemoveTargetId(item.id)}
                    >
                      Remove
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        ))}
      </div>

      <Button
        variant="primary"
        className={compact ? "mx-3 mb-3 h-10 w-[calc(100%-24px)] rounded-full text-sm" : "mt-3 h-10 w-full rounded-full text-sm"}
        onClick={onCopyLink}
      >
        Copy &amp; Share link
      </Button>

      <RemoveUserAccessDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTargetId(null);
        }}
        onConfirm={handleRemove}
      />
    </div>
  );
}
