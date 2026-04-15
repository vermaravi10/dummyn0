import { Project } from "./types";

// Minimal project data - will be replaced with real API data
export function createProjectFromId(projectId: string): Project {
  return {
    id: projectId,
    name: `Project ${projectId}`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
