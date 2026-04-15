"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Infinity,
  Link2,
  Mail,
  MoreVertical,
} from "lucide-react";
import { LinkedAccount } from "./types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface LinkedAccountsListProps {
  accounts: LinkedAccount[];
  onLinkCompanyAccount?: () => void;
  onDelinkAccount?: (accountId: string) => void;
  onSetPrimary?: (accountId: string) => void;
  onChangePassword?: (accountId: string) => void;
}

const providerIconMap: Record<LinkedAccount["provider"], typeof Mail> = {
  email: Mail,
  github: Mail,
  google: Mail,
  company: Link2,
  meta: Infinity,
};

export function LinkedAccountsList({
  accounts,
  onLinkCompanyAccount,
  onDelinkAccount,
  onSetPrimary,
  onChangePassword,
}: LinkedAccountsListProps) {
  return (
    <div className="space-y-3">
      {accounts.map((account) => {
        const Icon = providerIconMap[account.provider] ?? Mail;
        const isLinkRow = account.kind === "company-link";
        const isCompanyLinked = account.kind === "company-linked";

        if (isLinkRow) {
          return (
            <div
              key={account.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[var(--n0-border-secondary)] bg-white px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--n0-border-secondary)] bg-[var(--n0-bg-soft)]">
                  <Icon className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                    {account.label}
                  </p>
                  <p className="text-xs text-[var(--n0-text-secondary)]">{account.email}</p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="h-8 rounded-full px-4"
                onClick={onLinkCompanyAccount}
              >
                Link
              </Button>
            </div>
          );
        }

        return (
          <div
            key={account.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--n0-border-tertiary)] bg-[var(--n0-bg-soft)] px-4 py-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white">
                <Icon className="h-4 w-4 text-[var(--n0-text-primary)]" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                    {account.label}
                  </p>
                  {account.isPrimary && (
                    <Badge
                      variant="secondary"
                      className="border border-[var(--n0-border-secondary)] bg-white text-[10px] font-semibold uppercase tracking-wide text-[var(--n0-text-secondary)]"
                    >
                      Primary
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-[var(--n0-text-secondary)]">{account.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isCompanyLinked ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-full border-[#E56A67] px-3 text-xs text-[var(--n0-text-danger)]"
                  onClick={() => onDelinkAccount?.(account.id)}
                >
                  Delink
                </Button>
              ) : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--n0-border-secondary)] bg-white text-[var(--n0-text-secondary)] hover:text-[var(--n0-text-primary)]"
                    aria-label="Linked account options"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  side="bottom"
                  sideOffset={6}
                  collisionPadding={12}
                  className="z-[1300] w-44 rounded-xl border border-[var(--n0-border-secondary)] bg-white shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                >
                  {/* <DropdownMenuItem
                    className="text-[var(--n0-text-danger)] focus:text-[var(--n0-text-danger)]"
                    onSelect={() => onDelinkAccount?.(account.id)}
                  >
                    Delink
                  </DropdownMenuItem> */}
                  <DropdownMenuItem onSelect={() => onSetPrimary?.(account.id)}>
                    Set as Primary
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => onChangePassword?.(account.id)}
                    className={account.canChangePassword === false ? "text-[#9AA0A6]" : ""}
                    disabled={account.canChangePassword === false}
                  >
                    Change Password
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        );
      })}
    </div>
  );
}

