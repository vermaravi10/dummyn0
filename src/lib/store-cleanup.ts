/**
 * Store Cleanup Utility
 *
 * Centralized function to clear all playground stores and sessionStorage keys.
 * Called on logout, home navigation, or project change.
 */

import { usePlaygroundStore } from "@/stores/playground-store";
import { usePreviewStore } from "@/stores/preview-store";
import { useCodeStore } from "@/stores/code-store";
import { useProjectStore } from "@/stores/project.store";
import { webContainerService } from "@/lib/webcontainer-service";
import { isWebContainerFallbackEnabled } from "@/lib/preview-flags";

/**
 * Clear all playground stores and sessionStorage keys
 * @param projectId Optional project ID to clear specific project's storage keys
 */
export function clearPlaygroundStores(projectId?: string | null): void {
  try {
    // Clear all stores
    const playgroundStore = usePlaygroundStore.getState();
    if (playgroundStore.reset) {
      playgroundStore.reset();
    } else {
      // Fallback: manually clear if reset doesn't exist
      playgroundStore.setMessages([]);
      playgroundStore.clearEditTimeline();
      playgroundStore.clearSuggestions();
      playgroundStore.clearErrors();
      playgroundStore.setProgress(null, []);
      playgroundStore.setInlineProgress([]);
      playgroundStore.setMultiselect(null);
      playgroundStore.setProjectId(null);
      playgroundStore.setChatId(null);
      playgroundStore.setConversationId(null);
    }

    const previewStore = usePreviewStore.getState();
    if (projectId) {
      previewStore.clearPreviewForProject(projectId);
    }
    previewStore.reset();
    useCodeStore.getState().clearFilesystem();
    useProjectStore.getState().clearCurrentProjectId();

    // Clear persisted project selection from localStorage.
    if (typeof window !== "undefined") {
      window.localStorage.removeItem("n0-current-project");
    }

    // Clear sessionStorage keys
    // Note: Currently using fixed keys (not project-scoped) for simplicity
    // Clear all matching keys regardless of projectId
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (
        key &&
        (key === "n0-playground-v1" ||
          key === "n0-preview-v1" ||
          key === "n0-code-v1" ||
          key.startsWith("n0-playground-v1-") ||
          key.startsWith("n0-preview-v1-") ||
          key.startsWith("n0-code-v1-"))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => sessionStorage.removeItem(key));

    if (isWebContainerFallbackEnabled()) {
      // Stop WebContainer dev server (fire and forget)
      webContainerService.stopDevServer().catch((error) => {
        console.warn("[store-cleanup] Error stopping dev server:", error);
      });
    } else {
      console.info(
        "[store-cleanup] WebContainer fallback disabled; skipping dev server stop"
      );
    }

    console.log("[store-cleanup] Cleared all playground stores", {
      projectId: projectId || "all",
    });
  } catch (error) {
    console.error("[store-cleanup] Error clearing stores:", error);
  }
}
