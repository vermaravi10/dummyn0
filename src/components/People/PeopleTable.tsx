import { useMemo, useState } from "react";
import UiTable from "../../components/ui/table/UiTable";
import { PeopleMember, PeopleRole, PeopleStatus } from "./types";
import { PeopleActions } from "./PeopleActions";
import { TableColumn } from "../ui/table/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, CheckCircle2, Info, Clock3 } from "lucide-react";
import { assetPath } from "@/lib/assetPath";

interface Props {
    members: PeopleMember[];
    onRoleSelect?: (member: PeopleMember, role: PeopleRole) => void;
    onRemove?: (member: PeopleMember) => void;
}

export function PeopleTable({ members, onRoleSelect, onRemove }: Props) {
    const [openRoleFor, setOpenRoleFor] = useState<string | null>(null);
    const [roleSort, setRoleSort] = useState<"asc" | "desc" | null>(null);
    const AvatarDisplay = ({ row }: { row: PeopleMember }) => {
      const [failed, setFailed] = useState(false);
      if (!row.avatarUrl || failed) {
        return (
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2F6] text-[11px] font-semibold text-[#47586E]">
            {getInitials(row.name)}
          </div>
        );
      }
      return (
        <div className="h-9 w-9 rounded-lg overflow-hidden bg-[#EEF2F6]">
          <img
            src={row.avatarUrl}
            alt={row.name}
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
        </div>
      );
    };

    const getInitials = (name: string) =>
      name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const formatCredits = (value?: number) => {
      if (value === undefined || value === null) return "-";
      return `${value.toFixed(2)} Credits`;
    };

    const statusStyles: Record<PeopleStatus, { bg: string; dot: string; text: string; iconColor: string }> = {
      Active: { bg: "bg-[#E9F8EF]", dot: "bg-[#2E7D32]", text: "text-[#1D710F]", iconColor: "#1D710F" },
      Pending: { bg: "bg-[#FFF5E6]", dot: "bg-[#D17A00]", text: "text-[#B37700]", iconColor: "#B37700" },
      Cancelled: { bg: "bg-[#F2F4F7]", dot: "bg-[#9AA0A6]", text: "text-[#1D283A]", iconColor: "#1D283A" },
    };

    const sortedMembers = useMemo(() => {
      if (!roleSort) return members;
      const multiplier = roleSort === "asc" ? 1 : -1;
      return [...members].sort((a, b) =>
        a.role.localeCompare(b.role) * multiplier
      );
    }, [members, roleSort]);

    const toggleRoleSort = () => {
      setRoleSort((prev) => {
        if (prev === "asc") return "desc";
        if (prev === "desc") return null;
        return "asc";
      });
    };

    const columns: TableColumn<PeopleMember>[] = [
        {
  key: "member",
  label: "Members",
  render: (row: PeopleMember) => (
    <div className="flex items-center gap-3">
      <AvatarDisplay row={row} />

      <div className="min-w-0">
        <div className="flex items-center gap-2 font-semibold text-[#192028] leading-tight">
          <span className="truncate">{row.name}</span>
          {row.isYou && (
            <span className="text-[11px] font-semibold text-[#1D283A] bg-[#E7EEFF] px-2 py-[3px] rounded-full">
              You
            </span>
          )}
        </div>
        <div className="text-xs text-[#6A6E72] truncate">
          {row.email}
        </div>
      </div>
    </div>
  ),
},
        {
            key: "joinedAt",
            label: "Join Date",
            render: (row: PeopleMember) => (
                <span className="text-sm text-black whitespace-nowrap">
                    {row.joinedAt || "-"}
                </span>
            ),
        },
        {
            key: "role",
            label: (
              <button
                type="button"
                onClick={toggleRoleSort}
                className="inline-flex items-center gap-1 text-[#192028] hover:text-[#1D283A]"
                aria-label="Sort by role"
              >
                <span className="font-semibold">Role</span>
                <img
                  src={assetPath("/assets/sort-icon.svg")}
                  alt="Sort"
                  className={`h-3 w-3 text-[#9AA0A6] ${roleSort === "desc" ? "rotate-180" : ""}`}
                />
              </button>
            ),
            render: (row: PeopleMember) => {
              const isLocked = row.status === "Cancelled" || row.isYou;
              if (isLocked) {
                return (
                  <div className="flex items-center gap-1 text-sm text-black px-2 py-1">
                    <span>{row.role}</span>
                  </div>
                );
              }
              return (
                <DropdownMenu
                  open={openRoleFor === row.id}
                  onOpenChange={(open) => setOpenRoleFor(open ? row.id : null)}
                >
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-1 text-sm text-black px-2 py-1 rounded-md hover:bg-[#F4F6F9] transition-colors">
                      <span>{row.role}</span>
                      <ChevronDown size={14} className="text-[#9AA0A6]" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="start"
                    side="bottom"
                    sideOffset={6}
                    collisionPadding={12}
                    className="z-[1300] w-32 rounded-xl border border-[#E5E7EB] bg-white shadow-[0_16px_34px_rgba(0,0,0,0.12)] px-1 py-1"
                  >
                    {(["Owner", "Admin", "Editor", "Viewer"] as PeopleRole[]).map(
                      (role) => (
                        <DropdownMenuItem
                          key={role}
                          className="flex items-center justify-between text-sm text-[#192028] rounded-lg px-2 py-2 hover:bg-[#F5F7FB]"
                          onSelect={(e) => {
                            e.preventDefault();
                            setOpenRoleFor(null);
                            onRoleSelect?.(row, role);
                          }}
                        >
                          <span>{role}</span>
                          {row.role === role && (
                            <span className="text-[11px] text-[#6A6E72]">✓</span>
                          )}
                        </DropdownMenuItem>
                      )
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            },
        },
        {
            key: "status",
            label: "Status",
            render: (row: PeopleMember) => {
              const Icon =
                row.status === "Active"
                  ? CheckCircle2
                  : row.status === "Cancelled"
                  ? Info
                  : Clock3;

              return (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-[6px] text-xs font-semibold ${statusStyles[row.status].bg} ${statusStyles[row.status].text}`}
                >
                  <Icon size={13} style={{ color: statusStyles[row.status].iconColor }} />
                  {row.status}
                </span>
              );
            },
        },
        {
            key: "monthlyUsage",
            label: "Monthly Usage",
            render: (row: PeopleMember) => (
                <span className="text-sm text-black whitespace-nowrap">
                    {formatCredits(row.monthlyUsage)}
                </span>
            ),
        },
        {
            key: "totalUsage",
            label: "Total Usage",
            render: (row: PeopleMember) => (
                <span className="text-sm text-black whitespace-nowrap">
                    {formatCredits(row.totalUsage)}
                </span>
            ),
        },
        {
            key: "actions",
            label: "",
            align: "right",
            render: (row: PeopleMember) => (
                <PeopleActions
                  member={row}
                  onRemove={onRemove}
                  disableRemove={row.isYou}
                />
            ),
        },
    ];

    return (
      <div className="rounded-2xl border border-[#E5E7EB] bg-white overflow-hidden shadow-[0_12px_24px_rgba(0,0,0,0.05)] md:shadow-none">
        <UiTable
          columns={columns}
          rows={sortedMembers}
          rowKey="id"
          emptyText="No Members Found"
          wrapperClassName="border-0 overflow-x-auto md:overflow-x-hidden [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#D9E2EC] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb:hover]:bg-[#BCC8D6]"
          tableClassName="w-full [&_thead_tr]:bg-white [&_thead_tr]:text-sm [&_thead_tr]:text-[#202939] [&_thead_tr_th]:text-[#202939] [&_thead_tr_th]:font-semibold [&_thead_tr_th]:tracking-wide [&_thead_tr_th]:px-4 [&_thead_tr_th]:py-3 [&_thead_tr]:border-b [&_thead_tr]:border-[#EDEFF3] [&_tbody_td]:px-4 [&_tbody_td]:py-3 [&_tbody_td]:align-middle [&_tbody_td]:text-sm [&_tbody_tr]:border-0"
          rowClassName="border-0 hover:bg-[#F8FAFF]"
        />
      </div>
    );
}
