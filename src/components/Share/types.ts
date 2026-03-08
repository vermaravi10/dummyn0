export type SharePermission = "View" | "Edit" | "Admin";

export type LinkAccess = "Only Invited" | "Workspace" | "Public";

export interface InviteChip {
  email: string;
  valid: boolean;
}

export interface AccessPerson {
  id: string;
  name: string;
  email: string;
  initials: string;
  color: string;
  role: AccessRole;
}

export type AccessRole = "Owner" | "Admin" | "Edit" | "View";

export interface RemoveTarget {
  id: string;
  name: string;
}
