# Design Changelog

This document captures all design-related changes made in the current migration effort (tokenization + dialog consistency fixes), based on the current working tree.

## Status

- Build status: `npm run build` passes.
- Migration status: In progress (core foundation done, component sweep partially complete).

## Objectives

1. Move hardcoded style values toward centralized design tokens.
2. Keep visual output unchanged while refactoring.
3. Fix regressions introduced during migration (especially popup/dialog backgrounds and close controls).

## 1) Global Design System Foundation

### Added

- `src/app/globals.scss`

### Removed

- `src/app/globals.css`

### Updated

- `src/app/layout.tsx` (global stylesheet import switched from CSS to SCSS)
- `src/app/page.tsx` (home background moved from inline style to global tokenized class)

### What was introduced in `globals.scss`

- Base semantic mappings:
  - `--background`, `--foreground`, `--border`, `--muted-foreground`
- Font tokens:
  - `--font-family-base`, `--font-family-fallback`
- Toast semantic tokens + base shadow token
- Home page gradient token and utility class:
  - `--home-main-gradient`
  - `.home-main-gradient`
- Alias tokens used to safely replace repeated hardcoded values (same visual values):
  - Text: `--n0-text-primary`, `--n0-text-secondary`, `--n0-text-muted`, `--n0-text-subtle`, `--n0-text-strong`, `--n0-text-danger`, `--n0-text-success`
  - Background: `--n0-bg-hover`, `--n0-bg-soft`, `--n0-bg-soft-2`, `--n0-bg-tint`, `--n0-bg-tag`, `--n0-bg-track`, `--n0-bg-active`
  - Border: `--n0-border-primary`, `--n0-border-secondary`, `--n0-border-tertiary`, `--n0-border-danger`, `--n0-border-scroll`, `--n0-border-scroll-hover`

## 2) Component-Level Tokenization Pass

Broad replacements were applied across app/component files to convert repeated hardcoded Tailwind hex classes into token-based classes, preserving value parity.

Examples:

- `text-[#192028]` -> `text-[var(--n0-text-primary)]`
- `text-[#6A6E72]` -> `text-[var(--n0-text-secondary)]`
- `bg-[#F4F6F9]` -> `bg-[var(--n0-bg-hover)]`
- `hover:bg-[#F4F6F9]` -> `hover:bg-[var(--n0-bg-hover)]`
- `border-[#E3ECF5]` -> `border-[var(--n0-border-primary)]`
- `font-stackSans` -> `font-[var(--font-family-base)]`

### Areas touched

- `src/app/*` auth and project pages
- `src/components/Account/*`
- `src/components/Auth/*`
- `src/components/Home/*`
- `src/components/Integrations/*`
- `src/components/OnBoarding/*`
- `src/components/People/*`
- `src/components/Playground/*`
- `src/components/Profile/*`
- `src/components/Publish/*`
- `src/components/Settings/*`
- `src/components/Share/*`
- `src/components/Workspace/*`
- `src/components/ui/*`

## 3) Dialog / Popup Regression Fixes

### Root cause

`DialogContent`/`DrawerContent` defaulted to `bg-background`.  
After token mapping, `bg-background` resolved to the app canvas tone, causing many popups to look gray instead of white.

### Fix

- `src/components/ui/dialog.tsx`
  - Default dialog surface changed to `bg-white`.
- `src/components/ui/drawer.tsx`
  - Default drawer surface changed to `bg-white`.

### Result

- Dialog and drawer content backgrounds return to expected white surfaces without forcing per-dialog overrides.

## 4) Close (`X`) Consistency Fixes

### Shared primitive update

- `src/components/ui/dialog.tsx`
  - Standardized close-button style for tokenized UI.

### Dialogs explicitly fixed for missing close controls

- `src/components/People/InviteMemberDialog.tsx` (`showCloseButton`)
- `src/components/People/RemoveMemberDialog.tsx` (`showCloseButton`)
- `src/components/People/RoleUpdateDialog.tsx` (`showCloseButton`)
- `src/components/Playground/MultiselectModal.tsx` (`showCloseButton`)

## 5) Role Update Dialog Specific Corrections

- `src/components/People/RoleUpdateDialog.tsx`
  - Fixed role transition text formatting/encoding.
  - Fixed member info separator formatting.
  - Added consistent top-right close behavior.

## 6) Encoding Cleanup Touchpoints

During migration, a few characters displayed as mojibake (`â†’`, `â€¢`, `âœ“`) in People dialogs.  
These were normalized in affected dialog strings.

## 7) Tooling / Dependency Changes

- `package.json`
- `package-lock.json`

Added Sass support for Next.js SCSS pipeline (`sass` dev dependency) so global SCSS tokens compile correctly.

## 8) Verification Performed

- Multiple full `npm run build` runs after major refactors and fixes.
- Current codebase state compiles successfully.

## 9) Current Known Limitations

1. Migration is intentionally incremental; several brand/special-case values remain hardcoded to prevent accidental visual drift.
2. Some components still carry non-tokenized custom shades or gradients pending targeted, design-reviewed conversion.

## 10) Full Changed File List (Design Migration Session)

```text
src/app/(authorised)/project/[projectId]/page.tsx
src/app/(unauthorised)/forgot-password/page.tsx
src/app/(unauthorised)/login/page.tsx
src/app/(unauthorised)/reset-password/page.tsx
src/app/(unauthorised)/signup/page.tsx
src/app/globals.css (deleted)
src/app/globals.scss (added)
src/app/layout.tsx
src/app/page.tsx
src/components/Account/AccountDetails.tsx
src/components/Account/DeleteAccountDialog.tsx
src/components/Account/LinkedAccountsList.tsx
src/components/Account/SetUpAuthenticatorDialog.tsx
src/components/Account/SetupPhoneDialog.tsx
src/components/Account/SignInSSODialog.tsx
src/components/Account/UpdatePasswordDialog.tsx
src/components/Auth/AuthForm.tsx
src/components/Auth/AuthLeftSider.tsx
src/components/Auth/AuthModal.tsx
src/components/Auth/PasswordRequirements.tsx
src/components/Auth/ResetPageNavbar.tsx
src/components/Auth/ResetPasswordContent.tsx
src/components/Home/Header/index.tsx
src/components/Home/HeroSection/index.tsx
src/components/Integrations/ConfirmTwoWaySyncDialog.tsx
src/components/Integrations/IntegrationsDetails.tsx
src/components/Integrations/LinkWorkspaceGithubDialog.tsx
src/components/Integrations/SyncWorkspaceGithubDialog.tsx
src/components/OnBoarding/OnBoarding.tsx
src/components/People/InviteMemberDialog.tsx
src/components/People/PeopleActions.tsx
src/components/People/PeopleDetail.tsx
src/components/People/PeopleTable.tsx
src/components/People/RemoveMemberDialog.tsx
src/components/People/RoleUpdateDialog.tsx
src/components/Playground/BuildingPreviewModal.tsx
src/components/Playground/ChatInput.tsx
src/components/Playground/ChatMessage.tsx
src/components/Playground/ChatPanel.tsx
src/components/Playground/CodeEditor.tsx
src/components/Playground/DesktopPlaygroundHeader.tsx
src/components/Playground/DeviceFrames.tsx
src/components/Playground/EditTimeline.tsx
src/components/Playground/FileExplorer.tsx
src/components/Playground/GitIntegrationUI.tsx
src/components/Playground/MobileChatInput.tsx
src/components/Playground/MobileCodeView.tsx
src/components/Playground/MobilePlaygroundHeader.tsx
src/components/Playground/MultiselectModal.tsx
src/components/Playground/PlaygroundContentArea.tsx
src/components/Playground/ProgressPanel.tsx
src/components/Playground/ShareProjectUI.tsx
src/components/Playground/SuggestionChips.tsx
src/components/Profile/ProfileDrawer.tsx
src/components/Profile/ProfileDropdown.tsx
src/components/Publish/PublishFlow.tsx
src/components/Settings/Domains/AICustomizeModal.tsx
src/components/Settings/Domains/ConnectExistingDomainFlow.tsx
src/components/Settings/Domains/DomainsDetails.tsx
src/components/Settings/KnowledgeBase/KnowledgeBaseDetails.tsx
src/components/Settings/PrivacySecurity/PrivacySecurityDetails.tsx
src/components/Settings/SettingsContent.tsx
src/components/Settings/SettingsDrawer.tsx
src/components/Settings/SettingsModal.tsx
src/components/Settings/SettingsSidebar.tsx
src/components/Share/PeopleWithAccessPanel.tsx
src/components/Share/RemoveUserAccessDialog.tsx
src/components/Share/ShareProjectPanel.tsx
src/components/Workspace/CreateWorkspace.tsx
src/components/Workspace/DeleteWorkspaceDialog.tsx
src/components/Workspace/LeaveWorkspaceDialog.tsx
src/components/Workspace/WorkspaceDetails.tsx
src/components/Workspace/WorkspaceForm.tsx
src/components/Workspace/WorkspaceItem.tsx
src/components/ui/button.tsx
src/components/ui/checkbox.tsx
src/components/ui/dialog.tsx
src/components/ui/drawer.tsx
```

