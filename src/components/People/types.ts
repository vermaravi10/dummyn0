export type PeopleRole = "Owner" | "Admin" | "Editor" | "Viewer";
export type PeopleStatus = "Active" | "Pending" | "Cancelled";

export interface PeopleMember {
  id: string;
  name: string;
  email: string;
  role: PeopleRole;
  status: PeopleStatus;
  joinedAt?: string;
  monthlyUsage?: number;
  totalUsage?: number;
  avatarUrl?: string;
  isYou?: boolean;
}
