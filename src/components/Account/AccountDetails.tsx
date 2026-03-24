"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Shield,
  Smartphone,
} from "lucide-react";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { accountProfileMock, linkedAccountsMock } from "./mock-data";
import { LinkedAccountsList } from "./LinkedAccountsList";
import { validateEmail } from "@/lib/validation";
import { SignInSSODialog } from "./SignInSSODialog";
import { LinkedAccount } from "./types";
import { UpdatePasswordDialog } from "./UpdatePasswordDialog";
import { SetUpAuthenticatorDialog } from "./SetUpAuthenticatorDialog";
import { SetupPhoneDialog } from "./SetupPhoneDialog";
import { notify } from "@/lib/notify";
import { DeleteAccountDialog } from "./DeleteAccountDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter } from "next/navigation";

export function AccountDetails() {
  const router = useRouter();
  const [profile, setProfile] = useState(accountProfileMock);
  const [authAppEnabled, setAuthAppEnabled] = useState(false);
  const [phoneEnabled, setPhoneEnabled] = useState(false);
  const [chatSuggestions, setChatSuggestions] = useState(true);
  const [generationSound, setGenerationSound] = useState<
    "once" | "always" | "never"
  >("always");
  const [ssoDialogOpen, setSsoDialogOpen] = useState(false);
  const [updatePasswordOpen, setUpdatePasswordOpen] = useState(false);
  const [authSetupOpen, setAuthSetupOpen] = useState(false);
  const [phoneSetupOpen, setPhoneSetupOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [linkedAccounts, setLinkedAccounts] =
    useState<LinkedAccount[]>(linkedAccountsMock);

  const existingUsernames = new Set(["allen_solitude", "john_doe", "alen_soly"]);
  const normalizedUsername = profile.username.trim().toLowerCase();
  const hasInvalidUsernameChars = /[^a-zA-Z0-9_]/.test(profile.username);
  const usernameAlreadyExists =
    normalizedUsername.length > 0 &&
    existingUsernames.has(normalizedUsername) &&
    normalizedUsername !== accountProfileMock.username.toLowerCase();

  const usernameError = hasInvalidUsernameChars
    ? "Special characters like !@#$% are not allowed."
    : usernameAlreadyExists
      ? "User name already exists."
      : "";

  const emailError =
    profile.email.trim().length > 0 && !validateEmail(profile.email)
      ? "Email ID format Invalid."
      : "";

  const handleSsoSuccess = (tenantId: string) => {
    const linkedCompanyAccount: LinkedAccount = {
      id: `sso-${Date.now()}`,
      provider: "meta",
      kind: "company-linked",
      label: "Meta",
      email: `${tenantId}@meta.com`,
      canChangePassword: true,
    };

    setLinkedAccounts((prev) => {
      const withoutLinkRow = prev.filter((account) => account.kind !== "company-link");
      return [...withoutLinkRow, linkedCompanyAccount];
    });
  };

  const handleDelink = (accountId: string) => {
    setLinkedAccounts((prev) => {
      const remaining = prev.filter((account) => account.id !== accountId);
      const hasCompanyLinkRow = remaining.some(
        (account) => account.kind === "company-link"
      );
      if (hasCompanyLinkRow) return remaining;
      return [
        ...remaining,
        {
          id: "linked-company-link",
          provider: "company",
          kind: "company-link",
          label: "Link company account",
          email: "Use your organisation's single sign-on",
        },
      ];
    });
  };

  const handleSetPrimary = (accountId: string) => {
    setLinkedAccounts((prev) =>
      prev.map((account) => ({
        ...account,
        isPrimary: account.id === accountId,
      }))
    );
  };

  const handleChangePassword = () => {
    setUpdatePasswordOpen(true);
  };

  const handleAuthAppToggle = () => {
    if (authAppEnabled) {
      setAuthAppEnabled(false);
      return;
    }
    setAuthSetupOpen(true);
  };

  const handlePhoneToggle = () => {
    if (phoneEnabled) {
      setPhoneEnabled(false);
      return;
    }
    setPhoneSetupOpen(true);
  };

  const { copiedKey, copyToClipboard, showCopiedKey } = useCopyFeedback();

  const handleCopyProfileUrl = async () => {
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await copyToClipboard(profile.profileUrl, "profile-url");
      } else {
        const tempInput = document.createElement("input");
        tempInput.value = profile.profileUrl;
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
        showCopiedKey("profile-url");
      }
    } catch {
      notify.error("Failed to copy profile URL");
    }
  };

  return (
    <div className="flex h-full flex-col bg-white md:bg-transparent pb-24 md:pb-6 overflow-hidden">
      <div className="mx-auto w-full max-w-[380px] md:max-w-5xl flex flex-col gap-4 md:gap-5 h-full">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--n0-text-primary)]">
              Profile Settings
            </h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[var(--n0-border-scroll)] [&::-webkit-scrollbar-thumb:hover]:bg-[var(--n0-border-scroll-hover)] [&::-webkit-scrollbar-track]:bg-transparent">
          <div className="flex flex-col pb-6">
            <div className="relative h-[174px] overflow-hidden rounded-2xl border border-[var(--n0-border-tertiary)] bg-[linear-gradient(120deg,#FDF1EA_0%,#EFF4FF_52%,#F6F9FF_100%)]">
              <div className="absolute bottom-4 right-4 flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="h-9 rounded-full px-4 border-[var(--n0-border-tertiary)]"
                >
                  Go to Profile
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
                <button
                  type="button"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white bg-white/90 shadow-sm"
                  aria-label="Update profile photo"
                >
                  <Camera className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                </button>
              </div>
            </div>
            <div>
                <div className="relative flex h-auto justify-between rounded-2xl  bg-white px-6 pt-1 pb-4 pl-24">
                  <div className="absolute left-4 top-0 -translate-y-1/2">
                    <div className="relative">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3F4F6] text-lg font-semibold text-[var(--n0-text-primary)] shadow-[0_10px_20px_rgba(16,24,40,0.16)]">
                        {profile.initials}
                      </div>
                      <button
                        type="button"
                        className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-white bg-white shadow-md"
                        aria-label="Update profile photo"
                      >
                        <Camera className="h-3.5 w-3.5 text-[var(--n0-text-secondary)]" />
                      </button>
                    </div>
                  </div>

                  {/* <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      {profile.name}
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)]">
                      Manage your public identity
                    </p>
                  </div> */}
                 
                </div>
              </div>
            <section className="border-b border-[var(--n0-border-tertiary)] pb-6">
              <div className="mt-3">
                <div className="grid items-start gap-3 px-2 py-4 md:grid-cols-[minmax(360px,1fr)_360px] md:px-0">
                  <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      Profile
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)] md:whitespace-nowrap">
                      Your marketplace profile is the first impression for
                      potential customers.
                    </p>
                  </div>
                  <div className="flex items-center w-full">
                    <Input
                      value={profile.profileUrl}
                      readOnly
                      className="h-10 w-full rounded-lg border-[var(--n0-border-secondary)] bg-[#F9FBFF]"
                    />
                    <button
                      type="button"
                      className="flex h-10 w-10 items-center justify-center bg-[#F9FBFF] rounded-lg border border-[var(--n0-border-secondary)]"
                      aria-label="Copy profile link"
                      onClick={handleCopyProfileUrl}
                    >
                      {copiedKey === "profile-url" ? (
                        <Check className="h-4 w-4 text-[var(--n0-text-success)]" />
                      ) : (
                        <Copy className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="grid items-start gap-3 px-2 py-4 md:grid-cols-[minmax(360px,1fr)_360px] md:px-0">
                  <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      User Name
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)] md:whitespace-nowrap">
                      Your public identifier and profile URL
                    </p>
                  </div>
                  <div className="relative w-full">
                    <Input
                      value={profile.username}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          username: e.target.value,
                        }))
                      }
                      className="h-10 w-full rounded-lg border-[var(--n0-border-secondary)]"
                    />
                    {usernameError ? (
                      <div className="absolute left-0 top-full mt-1 flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                        <AlertCircle className="h-4 w-4" />
                        <span>{usernameError}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="grid items-start gap-3 px-2 py-4 md:grid-cols-[minmax(360px,1fr)_360px] md:px-0">
                  <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      Email
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)] md:whitespace-nowrap">
                      Your account&apos;s email address
                    </p>
                  </div>
                  <div className="relative w-full">
                    <Input
                      value={profile.email}
                      onChange={(e) =>
                        setProfile((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      className="h-10 w-full rounded-lg border-[var(--n0-border-secondary)] bg-[#F9FBFF]"
                    />
                    {emailError ? (
                      <div className="absolute left-0 top-full mt-1 flex items-center gap-1 text-xs text-[var(--n0-text-danger)]">
                        <AlertCircle className="h-4 w-4" />
                        <span>{emailError}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </section>

            <section className="border-b border-[var(--n0-border-tertiary)] pb-6">
              <div className="px-2 md:px-0 mt-3">
                <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                  Linked Accounts
                </p>
                <p className="text-xs text-[var(--n0-text-secondary)]">
                  Manage your connected accounts.
                </p>
              </div>
              <div className="mt-4 px-2 md:px-0">
                <LinkedAccountsList
                  accounts={linkedAccounts}
                  onLinkCompanyAccount={() => setSsoDialogOpen(true)}
                  onDelinkAccount={handleDelink}
                  onSetPrimary={handleSetPrimary}
                  onChangePassword={handleChangePassword}
                />
              </div>
            </section>

            <section className="border-b border-[var(--n0-border-tertiary)] pb-6">
              <div className="px-2 md:px-0 mt-3">
                <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                  Two Factor Authentication
                </p>
                <p className="text-xs text-[var(--n0-text-secondary)]">
                  Others can take your project and create something new from it.
                </p>
              </div>
              <div className="mt-3 space-y-3">
                {[
                  {
                    id: "auth-app",
                    label: "Authenticator App",
                    description: "",
                    icon: Shield,
                    checked: authAppEnabled,
                    onToggle: handleAuthAppToggle,
                  },
                  {
                    id: "phone",
                    label: "Phone",
                    description: "",
                    icon: Smartphone,
                    checked: phoneEnabled,
                    onToggle: handlePhoneToggle,
                  },
                ].map((row) => {
                  const Icon = row.icon;
                  return (
                    <div
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--n0-border-tertiary)] bg-[var(--n0-bg-tint)] px-3 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--n0-border-secondary)] bg-white">
                          <Icon className="h-4 w-4 text-[var(--n0-text-primary)]" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[var(--n0-text-primary)]">
                            {row.label}
                          </p>
                          {row.description ? (
                            <p className="text-xs text-[var(--n0-text-secondary)]">
                              {row.description}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => row.onToggle()}
                        className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${
                          row.checked ? "bg-[var(--n0-bg-active)]" : "bg-[var(--n0-bg-track)]"
                        }`}
                        aria-pressed={row.checked}
                        aria-label={`${row.label} toggle`}
                      >
                        <span
                          className={`absolute left-0.5 top-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.22)] transition-transform ${
                            row.checked ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="border-b border-[var(--n0-border-tertiary)] pb-6">
              <div>
                <div className="flex items-center justify-between gap-3 px-2 py-4 md:px-0">
                  <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      Chat Suggestions
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)]">
                      Show helpful suggestions in the chat interface to enhance your experience.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setChatSuggestions((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${
                      chatSuggestions ? "bg-[var(--n0-bg-active)]" : "bg-[var(--n0-bg-track)]"
                    }`}
                    aria-pressed={chatSuggestions}
                    aria-label="Chat suggestions toggle"
                  >
                    <span
                      className={`absolute left-0.5 top-0.5 inline-block h-5 w-5 transform rounded-full bg-white shadow-[0_1px_3px_rgba(16,24,40,0.22)] transition-transform ${
                        chatSuggestions ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-3 px-2 py-4 md:px-0">
                  <div>
                    <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                      Generation Complete Sound
                    </p>
                    <p className="text-xs text-[var(--n0-text-secondary)]">
                      Plays a sound when generation is done.
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        className="flex h-9 min-w-[110px] items-center justify-between gap-2 rounded-lg border border-[var(--n0-border-secondary)] bg-white px-3 text-xs font-medium text-[var(--n0-text-primary)]"
                        aria-label="Generation sound settings"
                      >
                        <span className="capitalize">{generationSound}</span>
                        <ChevronDown className="h-4 w-4 text-[var(--n0-text-secondary)]" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      sideOffset={6}
                      className="z-[1300] w-[110px] rounded-xl border border-[var(--n0-border-secondary)] bg-white p-1 shadow-[0_16px_34px_rgba(0,0,0,0.12)]"
                    >
                      {(["once", "always", "never"] as const).map((option) => (
                        <DropdownMenuItem
                          key={option}
                          onSelect={() => setGenerationSound(option)}
                          className="flex items-center justify-between px-2 py-1.5 text-xs text-[var(--n0-text-primary)]"
                        >
                          <span className="capitalize">{option}</span>
                          {generationSound === option ? (
                            <Check className="h-3.5 w-3.5 text-[#28A745]" />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </section>

            <section className="pb-2">
              <div className="flex items-center justify-between gap-3 px-2 py-4 md:px-0">
                <div>
                  <p className="text-sm font-semibold text-[var(--n0-text-primary)]">
                    Delete Account
                  </p>
                  <p className="text-xs text-[var(--n0-text-secondary)]">
                    Deleting your account will remove all your projects and data.
                  </p>
                </div>
                <Button
                  variant="delete"
                  size="sm"
                  className="rounded-full px-4"
                  onClick={() => setDeleteAccountOpen(true)}
                >
                  Delete Account
                </Button>
              </div>
            </section>
          </div>
        </div>
      </div>
      <SignInSSODialog
        open={ssoDialogOpen}
        onOpenChange={setSsoDialogOpen}
        onSuccess={handleSsoSuccess}
      />
      <UpdatePasswordDialog
        open={updatePasswordOpen}
        onOpenChange={(open) => {
          setUpdatePasswordOpen(open);
        }}
      />
      <SetUpAuthenticatorDialog
        open={authSetupOpen}
        onOpenChange={setAuthSetupOpen}
        onVerified={() => {
          setAuthAppEnabled(true);
          notify.success("Authenticator app enabled");
        }}
      />
      <SetupPhoneDialog
        open={phoneSetupOpen}
        onOpenChange={setPhoneSetupOpen}
        onVerified={() => {
          setPhoneEnabled(true);
          notify.success("Phone authentication enabled");
        }}
      />
      <DeleteAccountDialog
        open={deleteAccountOpen}
        onOpenChange={setDeleteAccountOpen}
        workspaceName="yotta"
        accountEmail={profile.email}
        onDeleteSuccess={() => {
          notify.success("Account deleted successfully");
          router.push("/");
        }}
      />
    </div>
  );
}

