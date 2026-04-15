export interface Workspace {
  id: string;
  name: string;
  description?: string;
  icon: string; // Single letter or icon identifier
  iconUrl?: string; // Optional image URL for uploaded icons
  iconColor: string;
  isOwner: boolean;
  memberCount?: number;
  createdAt?: string;
}

export interface WorkspaceFormData {
  name: string;
  description: string;
}
