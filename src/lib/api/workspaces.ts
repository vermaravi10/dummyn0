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
