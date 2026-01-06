import { LucideIcon } from "lucide-react";

export interface MenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  action?: () => void;
  href?: string;
  badge?: string;
}

export interface MenuSection {
  id: string;
  title: string;
  items: MenuItem[];
}

export interface UserProfile {
  name: string;
  email: string;
  avatar?: string;
  initials: string;
  workspaceName?: string | null;
}

