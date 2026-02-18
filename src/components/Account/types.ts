export type LinkedAccountProvider =
  | "email"
  | "github"
  | "google"
  | "company"
  | "meta";

export type LinkedAccountKind =
  | "standard"
  | "company-link"
  | "company-linked";

export interface AccountProfile {
  name: string;
  username: string;
  email: string;
  profileUrl: string;
  initials: string;
}

export interface LinkedAccount {
  id: string;
  provider: LinkedAccountProvider;
  kind: LinkedAccountKind;
  label: string;
  email: string;
  isPrimary?: boolean;
  canChangePassword?: boolean;
  tenantId?: string;
}
