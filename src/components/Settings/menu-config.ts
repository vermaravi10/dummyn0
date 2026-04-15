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
} from "lucide-react";
import { MenuSection } from "../Profile/types";

export type SettingsMenuItemId =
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
        label: "John Doe",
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
