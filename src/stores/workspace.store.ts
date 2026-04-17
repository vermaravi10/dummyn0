"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useUserStore } from "./user.store";

export type WorkspaceSummary = {
  id: string;
  name: string;
  owner_id: string;
  created_at?: string;
};

type WorkspaceState = {
  workspaces: WorkspaceSummary[];
  currentWorkspaceId: string | null;
  hasHydrated: boolean;
  isLoading: boolean;
  error: string | null;
  setWorkspaces: (workspaces: WorkspaceSummary[]) => void;
  setCurrentWorkspaceId: (id: string | null) => void;
  setHasHydrated: (hasHydrated: boolean) => void;
  setWorkspaceLoading: (isLoading: boolean) => void;
  setWorkspaceError: (error: string | null) => void;
  clearWorkspaces: () => void;
};

const syncUserWorkspaceName = (
  workspaceId: string | null,
  workspaces: WorkspaceSummary[]
) => {
  const selected = workspaceId
    ? workspaces.find((workspace) => workspace.id === workspaceId)
    : null;
  useUserStore.getState().setUser({ workspaceName: selected?.name ?? null });
};

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      workspaces: [],
      currentWorkspaceId: null,
      hasHydrated: false,
      isLoading: false,
      error: null,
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
          const nextWorkspaceId = hasExisting ? existing : sorted[0]?.id ?? null;
          syncUserWorkspaceName(nextWorkspaceId, sorted);
          if (process.env.NODE_ENV !== "production") {
            console.log("[WorkspaceStore] setWorkspaces:resolve-active", {
              incomingCount: workspaces.length,
              persistedWorkspaceId: existing,
              usedPersisted: hasExisting,
              fallbackWorkspaceId: sorted[0]?.id ?? null,
              nextWorkspaceId,
            });
          }
          return {
            workspaces: sorted,
            currentWorkspaceId: nextWorkspaceId,
          };
        }),
      setCurrentWorkspaceId: (id) =>
        set((state) => {
          syncUserWorkspaceName(id, state.workspaces);
          const selectedWorkspace =
            state.workspaces.find((workspace) => workspace.id === id) ?? null;
          const nextState = {
            workspaces: state.workspaces,
            currentWorkspaceId: id,
            hasHydrated: state.hasHydrated,
            isLoading: state.isLoading,
            error: state.error,
          };
          if (process.env.NODE_ENV !== "production") {
            console.log("[WorkspaceStore] switch", {
              previousWorkspaceId: state.currentWorkspaceId,
              nextWorkspaceId: id,
              selectedWorkspace,
              snapshot: nextState,
            });
            console.log("[WorkspaceStore] state-after-switch", nextState);
          }
          return { currentWorkspaceId: id };
        }),
      setHasHydrated: (hasHydrated) => {
        if (process.env.NODE_ENV !== "production") {
          console.log("[WorkspaceStore] hydration:flag", { hasHydrated });
        }
        set({ hasHydrated });
      },
      setWorkspaceLoading: (isLoading) => set({ isLoading }),
      setWorkspaceError: (error) => set({ error }),
      clearWorkspaces: () =>
        set(() => {
          syncUserWorkspaceName(null, []);
          return {
            workspaces: [],
            currentWorkspaceId: null,
            isLoading: false,
            error: null,
          };
        }),
    }),
    {
      name: "n0-workspaces",
      storage: createJSONStorage(() => sessionStorage),
      onRehydrateStorage: () => {
        if (process.env.NODE_ENV !== "production") {
          console.log("[WorkspaceStore] hydration:start");
        }
        return (state, error) => {
          if (process.env.NODE_ENV !== "production") {
            console.log("[WorkspaceStore] hydration:done", {
              error: error ? String(error) : null,
              hydratedWorkspaceId: state?.currentWorkspaceId ?? null,
              hydratedWorkspaceCount: state?.workspaces?.length ?? 0,
            });
          }
          state?.setHasHydrated?.(true);
        };
      },
      partialize: (state) => ({
        workspaces: state.workspaces,
        currentWorkspaceId: state.currentWorkspaceId,
      }),
    }
  )
);
