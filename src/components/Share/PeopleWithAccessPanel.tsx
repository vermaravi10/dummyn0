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
    notify.success("Removed (1) User Successfully");
  };

  return (
    <div
      className={
        compact
          ? "w-full overflow-hidden rounded-2xl border border-[var(--n0-border-primary)] bg-white"
          : "w-full rounded-2xl border border-[var(--n0-border-primary)] bg-white p-4 shadow-[0_18px_38px_rgba(15,23,42,0.14)]"
      }
    >
      {compact ? (
          <div className="flex items-center justify-between border-b border-[var(--n0-border-tertiary)] px-4 py-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-full p-1 text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
              aria-label="Back to share panel"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <p className="text-lg leading-none font-semibold text-[var(--n0-text-primary)]">
              People with Access
            </p>
            <button
              type="button"
              onClick={() => onClose?.()}
              className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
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
            className="rounded-full p-1 text-[var(--n0-text-primary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Back to share panel"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <p className="text-md leading-none font-semibold text-[var(--n0-text-primary)]">
            People with Access
          </p>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-full p-1 text-[var(--n0-text-secondary)] hover:bg-[var(--n0-bg-hover)]"
            aria-label="Close people with access panel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      <div
        className={
          compact
            ? "max-h-[360px] space-y-2 overflow-y-auto px-3 py-3 pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)]"
            : "mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)]"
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
                <p className="truncate text-sm font-semibold text-[var(--n0-text-primary)]">{item.name}</p>
                <p className="truncate text-xs text-[var(--n0-text-secondary)]">{item.email}</p>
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
                    className="h-8 min-w-[84px] rounded-lg border border-[var(--n0-border-secondary)] bg-white px-2 text-sm text-[var(--n0-text-primary)] inline-flex items-center justify-between gap-2"
                  >
                    {item.role}
                    <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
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
                      className="text-[var(--n0-text-danger)] focus:text-[var(--n0-text-danger)]"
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

