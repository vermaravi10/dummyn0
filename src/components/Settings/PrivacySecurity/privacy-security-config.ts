export type PrivacyDropdownId =
  | "project-visibility"
  | "website-access"
  | "publish-externally";

export type PrivacyToggleId =
  | "restrict-invitations"
  | "data-collection-optout"
  | "mcp-server-access"
  | "disable-share-preview";

export interface DropdownOption {
  value: string;
  label: string;
  requiresUpgrade?: boolean;
}

export interface PrivacyDropdownSetting {
  id: PrivacyDropdownId;
  title: string;
  description: string;
  options: DropdownOption[];
  defaultValue: string;
}

export interface PrivacyToggleSetting {
  id: PrivacyToggleId;
  title: string;
  description: string;
  requiresPremium: boolean;
  premiumLabel?: string;
  defaultValue: boolean;
}

export const PLAN_TIER_LABEL = "Premium-N0" as const;


export const DROPDOWN_SETTINGS: PrivacyDropdownSetting[] = [
  {
    id: "project-visibility",
    title: "Default Project Visibility",
    description:
      "Choose whether new projects should be public, private (for workspace access only), or saved as drafts.",
    options: [
      { value: "anyone", label: "Anyone" },
      { value: "workspace", label: "Workspace" },
      { value: "only-me", label: "Only Me", requiresUpgrade: true },
    ],
    defaultValue: "workspace",
  },
  {
    id: "website-access",
    title: "Default Website Access",
    description:
      "Determine if new websites should be public or limited to logged-in members.",
    options: [
      { value: "anyone", label: "Anyone" },
      { value: "workspace", label: "Workspace" },
      { value: "only-me", label: "Only Me", requiresUpgrade: true },
    ],
    defaultValue: "anyone",
  },
  {
    id: "publish-externally",
    title: "Who can Publish Externally",
    description: "Control who can publish and deploy projects to web.",
    options: [
      { value: "editors-above", label: "Editors and above" },
      {
        value: "admins-owners",
        label: "Admins & Owners",
        requiresUpgrade: true,
      },
      { value: "owners-only", label: "Owners Only", requiresUpgrade: true },
    ],
    defaultValue: "editors-above",
  },
];

export const TOGGLE_SETTINGS: PrivacyToggleSetting[] = [
  {
    id: "restrict-invitations",
    title: "Restrict Workspace Invitations",
    description:
      "When enabled, only admins can invite members to this workspace.",
    requiresPremium: true,
    premiumLabel: PLAN_TIER_LABEL,
    defaultValue: true,
  },
  {
    id: "data-collection-optout",
    title: "Data Collection Opt out",
    description: "Stop data collection for this workspace.",
    requiresPremium: true,
    premiumLabel: PLAN_TIER_LABEL,
    defaultValue: false,
  },
  {
    id: "mcp-server-access",
    title: "MCP Server Access",
    description:
      "Enable or disable access to the MCP server for all workspace members.",
    requiresPremium: true,
    premiumLabel: PLAN_TIER_LABEL,
    defaultValue: false,
  },
  {
    id: "disable-share-preview",
    title: "Disable Share Preview",
    description:
      "When enabled, users cannot create temporary public app preview links accessible to everyone.",
    requiresPremium: true,
    premiumLabel: PLAN_TIER_LABEL,
    defaultValue: false,
  },
];
