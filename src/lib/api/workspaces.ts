export type WorkspaceSummary = {
  id: string;
  name: string;
  owner_id: string;
  created_at?: string;
  description?: string;
  avatarUrl?: string;
  slug?: string;
};

export type WorkspaceRow = WorkspaceSummary;

export type WorkspaceDetail = WorkspaceSummary;

export type CreateWorkspaceInput = {
  name: string;
};

export type UpdateWorkspaceInput = {
  id: string;
  name?: string;
  slug?: string;
  description?: string;
  avatar?: File | null;
};

export type WorkspaceKnowledge = {
  workspaceId: string;
  content: string;
  version?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
};
