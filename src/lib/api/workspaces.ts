export type WorkspaceSummary = {
  id: string;
  name: string;
  owner_id: string;
  created_at?: string;
};

export type WorkspaceRow = WorkspaceSummary;

export type CreateWorkspaceInput = {
  name: string;
};
