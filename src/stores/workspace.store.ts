"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type WorkspaceSummary = {
  id: string;
  name: string;
  owner_id: string;
  created_at?: string;
};

type WorkspaceState = {
  workspaces: WorkspaceSummary[];
  currentWorkspaceId: string | null;
  setWorkspaces: (workspaces: WorkspaceSummary[]) => void;
  setCurrentWorkspaceId: (id: string | null) => void;
  clearWorkspaces: () => void;
};

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      workspaces: [],
      currentWorkspaceId: null,
      setWorkspaces: (workspaces) =>
        set((state) => {
          const existing = state.currentWorkspaceId;
          const hasExisting = existing
            ? workspaces.some((workspace) => workspace.id === existing)
            : false;
          const sorted = [...workspaces].sort((a, b) => {
            const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
            const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
            return aTime - bTime;
          });
          return {
            workspaces: sorted,
            currentWorkspaceId: hasExisting ? existing : sorted[0]?.id ?? null,
          };
        }),
      setCurrentWorkspaceId: (id) => set({ currentWorkspaceId: id }),
      clearWorkspaces: () => set({ workspaces: [], currentWorkspaceId: null }),
    }),
    {
      name: "n0-workspaces",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        workspaces: state.workspaces,
        currentWorkspaceId: state.currentWorkspaceId,
      }),
    }
  )
);
