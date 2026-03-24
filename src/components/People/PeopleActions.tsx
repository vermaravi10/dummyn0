import { MoreVertical, Trash } from "lucide-react";
import { PeopleMember } from "./types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Props {
  member: PeopleMember;
  onRemove?: (member: PeopleMember) => void;
  disableRemove?: boolean;
}

export function PeopleActions({ member, onRemove, disableRemove }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground p-1 rounded-md transition-colors"
          aria-label={`Actions for ${member.name}`}
          disabled={disableRemove}
        >
          <MoreVertical size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side="left"
        sideOffset={0}
        collisionPadding={24}
        className="z-[1200] w-36 rounded-xl border border-[var(--n0-border-secondary)] shadow-[0_16px_34px_rgba(0,0,0,0.12)] px-2 py-1 bg-white"
      >
        <DropdownMenuItem
          disabled={disableRemove}
          className="flex items-center gap-2 text-sm text-[var(--n0-text-primary)] hover:bg-[#F5F7FB] rounded-lg px-2 py-2 data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed"
          onSelect={(e) => {
            if (disableRemove) return;
            onRemove?.(member);
          }}
        >
          <Trash size={14} className="text-[#9AA0A6]" />
          <span>Remove</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

