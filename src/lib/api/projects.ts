export type CreateProjectInput = {
  workspaceId: string;
  prompt: string;
};

export type CreateProjectResult = {
  id: string;
  chatId: string;
  prompt: string;
  name: string;
  status: string;
  currentVersion: {
    versionNumber: number;
    entryPoint: string | null;
  };
};

export type CreateProjectVersionInput = {
  projectId: string;
  prompt: string;
  versionNumber: number;
  entryPoint?: string | null;
};

export type CreateProjectVersionResult = {
  versionId: string;
  versionNumber: number;
  entryPoint: string | null;
  storagePath: string;
};
