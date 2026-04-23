import {
  User,
  Settings,
  Calendar,
  TrendingUp,
  Users,
  FlaskConical,
  Cookie,
  Sun,
  BookOpen,
  HelpCircle,
  LogOut,
  Globe,
  LibraryBig,
  Workflow,
  Shield,
  Plug,
  FileCode2,
  Cog,
} from "lucide-react";
import { MenuSection } from "../Profile/types";

export type SettingsMenuItemId =
  | "project-settings"
  | "project-knowledge"
  | "domains"
  | "knowledge-base"
  | "workspace-knowledge"
  | "integrations"
  | "privacy-security"
  | "connectors"
  | "website-info"
  | "workspace" // For individual workspace selection
  | "people"
  | "account"
  | "cookies"
  | "labs";

// Original menu config for ProfileDropdown (keep unchanged)
export const settingsMenuConfig: MenuSection[] = [
  {
    id: "workspaces",
    title: "WORKSPACES",
    items: [
      {
        id: "workspaces",
        label: "Workspaces",
        icon: Users,
      },
      {
        id: "people",
        label: "People",
        icon: Users,
      },
    ],
  },
  {
    id: "account",
    title: "ACCOUNT",
    items: [
      {
        id: "account",
        label: "Account",
        icon: User,
      },
      {
        id: "settings",
        label: "Settings",
        icon: Settings,
      },
      {
        id: "plan-billing",
        label: "Plan & Billing",
        icon: Calendar,
      },
      {
        id: "usage",
        label: "Usage",
        icon: TrendingUp,
      },
    ],
  },
];

// Separate menu config for Settings Modal/Drawer sidebar
export const settingsSidebarConfig: MenuSection[] = [
  {
    id: "projects",
    title: "PROJECTS",
    items: [
      {
        id: "project-settings",
        label: "Project Settings",
        icon: Cog,
      },
      {
        id: "domains",
        label: "Domains",
        icon: Globe,
      },
      {
        id: "integrations",
        label: "Integrations",
        icon: Workflow,
      },
      {
        id: "privacy-security",
        label: "Privacy & Security",
        icon: Shield,
      },
      {
        id: "connectors",
        label: "Connectors",
        icon: Plug,
      },
      {
        id: "website-info",
        label: "Website Info",
        icon: FileCode2,
      },
    ],
  },
  {
    id: "workspaces",
    title: "WORKSPACES",
    items: [
      {
        id: "people",
        label: "People",
        icon: Users,
      },
    ],
  },
  {
    id: "account",
    title: "ACCOUNT",
    items: [
      {
        id: "account",
        label: "Profile Settings",
        icon: User,
      },
      {
        id: "labs",
        label: "Labs",
        icon: FlaskConical,
      },
      {
        id: "cookies",
        label: "Cookies",
        icon: Cookie,
      },
    ],
  },
  {
    id: "knowledge-base",
    title: "KNOWLEDGE BASE",
    items: [
      {
        id: "project-knowledge",
        label: "Project Knowledge",
        icon: Settings,
      },
      {
        id: "workspace-knowledge",
        label: "Workspace Knowledge",
        icon: LibraryBig,
      },
    ],
  },
];

export const additionalMenuItems = [
  {
    id: "appearance",
    label: "Appearance",
    icon: Sun,
  },
  {
    id: "documentation",
    label: "Documentation",
    icon: BookOpen,
  },
  {
    id: "help",
    label: "Help",
    icon: HelpCircle,
  },
];

export const signOutItem = {
  id: "sign-out",
  label: "Sign Out",
  icon: LogOut,
};
