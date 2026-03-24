"use client";

import { useMemo, useState } from "react";
import { PeopleTable } from "./PeopleTable";
import { peopleMock } from "./mock-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { RoleUpdateDialog } from "./RoleUpdateDialog";
import { PeopleMember, PeopleRole } from "./types";
import { notify } from "@/lib/notify";
import { InviteMemberDialog } from "./InviteMemberDialog";
import { RemoveMemberDialog } from "./RemoveMemberDialog";

type TabType = "all" | "active" | "pending";

export function PeopleDetails() {
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>("all");
  const [members, setMembers] = useState<PeopleMember[]>(peopleMock);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    member: PeopleMember;
    role: PeopleRole;
  } | null>(null);
  const [removeTarget, setRemoveTarget] = useState<PeopleMember | null>(null);

  const filteredMembers = useMemo(() => {
    if (!search.trim()) return members;
    const query = search.toLowerCase();

    return members.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.email.toLowerCase().includes(query)
    );
  }, [search, members]);

  const tabFilteredMembers = useMemo(() => {
    if (activeTab === "active") {
      return filteredMembers.filter((m) => m.status === "Active");
    }
    if (activeTab === "pending") {
      return filteredMembers.filter((m) => m.status === "Pending");
    }
    return filteredMembers;
  }, [activeTab, filteredMembers]);

  const handleRoleSelect = (member: PeopleMember, role: PeopleRole) => {
    setPendingRoleChange({ member, role });
  };

  const handleConfirmRoleChange = () => {
    if (!pendingRoleChange) return;
    setMembers((prev) =>
      prev.map((m) =>
        m.id === pendingRoleChange.member.id
          ? { ...m, role: pendingRoleChange.role }
          : m
      )
    );
    notify.success("Role updated successfully");
    setPendingRoleChange(null);
  };

  const handleInvite = (emails: string[], role: PeopleRole) => {
    notify.success(
      `Successfully invited ${emails.length} user${emails.length > 1 ? "s" : ""}`
    );
  };

  const handleRemove = (member: PeopleMember) => {
    setRemoveTarget(member);
  };

  const handleConfirmRemove = () => {
    if (!removeTarget) return;
    setMembers((prev) => prev.filter((m) => m.id !== removeTarget.id));
    setRemoveTarget(null);
  };

  return (
    <div className="flex h-full flex-col bg-white md:bg-transparent pb-24 md:pb-6 overflow-hidden">
      <div className="mx-auto w-full max-w-[720px] md:max-w-5xl flex flex-col gap-4 md:gap-5 h-full">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--n0-text-primary)]">People</h2>
          </div>
        </div>

        {/* Desktop Search + Invite */}
        <div className="hidden md:flex items-center justify-between gap-4">
          <div className="relative w-[340px]">
            <Search
              size={16}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0A6]"
            />
            <Input
              placeholder="Search Member"
              className="pl-9 h-10 rounded-lg border-[var(--n0-border-secondary)]"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <Button
            variant="primary"
            size="sm"
            className="px-4"
            onClick={() => setInviteOpen(true)}
          >
            Invite Member
          </Button>
        </div>

        {/* Desktop Tabs */}
        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-[var(--n0-text-secondary)] border-b border-[var(--n0-border-secondary)] bg-white shadow-[0_1px_6px_rgba(0,0,0,0.06)]">
          {[
            { id: "all", label: "All Users" },
            { id: "active", label: "Active Users" },
            { id: "pending", label: "Pending Requests" },
          ].map((tab) => (
            <button
              key={tab.id}
              className={`p-2 border-b-2 transition-colors ${activeTab === tab.id
                  ? "border-[#005EFF] text-[#005EFF]"
                  : "border-transparent"
                }`}
              onClick={() => setActiveTab(tab.id as TabType)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Mobile Card */}
        <div className="md:hidden w-full">
          <div className="mx-auto w-full max-w-[380px] py-5 space-y-5">

            {/* Mobile Controls */}
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA0A6]"
                />
                <Input
                  placeholder="Search Member"
                  className="pl-9 h-9 rounded-xl border-[var(--n0-border-secondary)] bg-[var(--n0-white)]"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <Button
                variant="primary"
                className="px-4 h-9 rounded-xl whitespace-nowrap"
                onClick={() => setInviteOpen(true)}
              >
                Invite Member
              </Button>
            </div>

            {/* Mobile Tabs */}
            <div className="flex items-center gap-6 text-[13px] font-medium border-b border-[var(--n0-border-secondary)] px-1 pb-1">
              {[
                { id: "all", label: "All Users" },
                { id: "active", label: "Active Users" },
                { id: "pending", label: "Pending Requests" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  className={`pb-3 border-b-[1.5px] transition-colors ${activeTab === tab.id
                      ? "border-[#005EFF] text-[#005EFF]"
                      : "border-transparent text-[#9AA0A6]"
                    }`}
                  onClick={() => setActiveTab(tab.id as TabType)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

          </div>
        </div>

        {/* Desktop Table */}
        <div className="mt-1 flex-1 overflow-hidden">
          <div className="h-full max-h-[55vh] md:max-h-[62vh] overflow-y-auto pr-0.5 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
            <PeopleTable
              members={tabFilteredMembers}
              onRoleSelect={handleRoleSelect}
              onRemove={handleRemove}
            />
          </div>
        </div>
      </div>

      {/* Confirm role change */}
      <RoleUpdateDialog
        open={Boolean(pendingRoleChange)}
        member={pendingRoleChange?.member}
        nextRole={pendingRoleChange?.role}
        onCancel={() => setPendingRoleChange(null)}
        onConfirm={handleConfirmRoleChange}
      />

      <RemoveMemberDialog
        open={Boolean(removeTarget)}
        member={removeTarget}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleConfirmRemove}
      />

      <InviteMemberDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvite={handleInvite}
      />
    </div>
  );
}

