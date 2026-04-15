import generate from "@babel/generator";
import * as t from "@babel/types";
import { buildInventory } from "./nodeInventory";
import { classifyNodes } from "./nodeClassifier";
import { repairIds } from "./idRepairEngine";
import { registryManager } from "./registryManager";
import {
  InMemoryRegistryEntry,
  NodeInventory,
  ReconciliationAction,
  ReconciliationError,
  ReconciliationResult,
  ReconciliationScope,
} from "./types";

const previousInventories = new Map<string, NodeInventory[]>();

const inventoryFromRegistry = (entry: InMemoryRegistryEntry): NodeInventory => ({
  nodeId: entry.nodeId,
  filePath: entry.filePath,
  tag: entry.tag,
  parentTag: entry.parentTag,
  childCount: entry.childCount,
  textContent: null,
  // Unknown from registry-only snapshot (pre-HMR/module reload fallback).
  position: -1,
});

const parseMovedDetail = (
  detail?: string,
): { fromFile: string; toFile: string } | null => {
  if (!detail) return null;
  const parts = detail.split("|");
  if (parts.length !== 2) return null;
  const from = parts[0]?.replace("from:", "");
  const to = parts[1]?.replace("to:", "");
  if (!from || !to) return null;
  return { fromFile: from, toFile: to };
};

const buildNodeLookup = (
  inventoriesByFile: Map<string, NodeInventory[]>,
): Map<string, NodeInventory> => {
  const lookup = new Map<string, NodeInventory>();
  inventoriesByFile.forEach((inventory) => {
    inventory.forEach((node) => {
      if (!node.nodeId) return;
      lookup.set(node.nodeId, node);
    });
  });
  return lookup;
};

export const reconcile = (scope: ReconciliationScope): ReconciliationResult => {
  const timestamp = Date.now();
  const actions: ReconciliationAction[] = [];
  const errors: ReconciliationError[] = [];
  const filesProcessed = scope.files.map((file) => file.filePath);

  const currentInventories = new Map<string, NodeInventory[]>();
  const incomingInventories = new Map<string, NodeInventory[]>();
  const repairedAsts = new Map<string, { ast: t.File; originalContent: string }>();

  // STEP 1 — Build current inventories
  scope.files.forEach((file) => {
    const cached = previousInventories.get(file.filePath);
    if (cached) {
      currentInventories.set(file.filePath, cached);
      return;
    }

    const fromRegistry = registryManager
      .getByFile(file.filePath)
      .map((entry) => inventoryFromRegistry(entry));
    currentInventories.set(file.filePath, fromRegistry);
  });

  // STEP 2 — Build incoming inventories
  scope.files.forEach((file) => {
    try {
      const inventory = buildInventory(file.ast, file.filePath);
      incomingInventories.set(file.filePath, inventory);
    } catch (error) {
      errors.push({
        type: "parse-failed",
        filePath: file.filePath,
        message:
          error instanceof Error
            ? error.message
            : "Unable to build incoming inventory",
      });
      incomingInventories.set(file.filePath, []);
    }
  });

  // STEP 3 — Build allProjectInventories (pre-edit known state)
  const allProjectInventories = new Map<string, NodeInventory[]>();
  previousInventories.forEach((inventory, filePath) => {
    allProjectInventories.set(filePath, inventory);
  });

  registryManager.getAll().forEach((entry) => {
    if (entry.deletedAt !== null) return;
    if (allProjectInventories.has(entry.filePath)) return;
    const bucket = allProjectInventories.get(entry.filePath) ?? [];
    bucket.push(inventoryFromRegistry(entry));
    allProjectInventories.set(entry.filePath, bucket);
  });

  // STEP 4 + STEP 5 per file
  scope.files.forEach((file) => {
    const currentInventory = currentInventories.get(file.filePath) ?? [];
    const incomingInventory = incomingInventories.get(file.filePath) ?? [];

    const classifications = classifyNodes(
      currentInventory,
      incomingInventory,
      allProjectInventories,
      file.filePath,
    );

    const { repairedAST, actions: fileActions } = repairIds(
      file.ast,
      classifications,
      file.filePath,
    );

    actions.push(...fileActions);
    repairedAsts.set(file.filePath, {
      ast: repairedAST,
      originalContent: file.content,
    });
  });

  // STEP 6 — Update registry
  const repairedInventoriesByFile = new Map<string, NodeInventory[]>();
  repairedAsts.forEach((value, filePath) => {
    try {
      repairedInventoriesByFile.set(filePath, buildInventory(value.ast, filePath));
    } catch (error) {
      errors.push({
        type: "registry-sync-failed",
        filePath,
        message:
          error instanceof Error
            ? error.message
            : "Failed to build repaired inventory for registry sync",
      });
    }
  });

  const nodeLookup = buildNodeLookup(repairedInventoriesByFile);

  actions.forEach((action) => {
    try {
      if (action.type === "node-soft-deleted") {
        registryManager.softDelete(action.nodeId, action.filePath);
        return;
      }

      if (action.type === "cross-file-moved") {
        const moved = parseMovedDetail(action.detail);
        if (moved) {
          registryManager.markMoved(action.nodeId, moved.fromFile, moved.toFile);
        }
        const movedNode = nodeLookup.get(action.nodeId);
        if (movedNode) {
          registryManager.upsert({
            nodeId: action.nodeId,
            filePath: movedNode.filePath,
            tag: movedNode.tag,
            parentTag: movedNode.parentTag,
            childCount: movedNode.childCount,
            lastSeenAt: Date.now(),
          });
        }
        return;
      }

      const node = nodeLookup.get(action.nodeId);
      if (!node) {
        errors.push({
          type: "node-not-found",
          filePath: action.filePath,
          message: `Registry sync skipped for ${action.nodeId}`,
        });
        return;
      }

      registryManager.upsert({
        nodeId: action.nodeId,
        filePath: node.filePath,
        tag: node.tag,
        parentTag: node.parentTag,
        childCount: node.childCount,
        lastSeenAt: Date.now(),
      });
    } catch (error) {
      errors.push({
        type: "registry-sync-failed",
        filePath: action.filePath,
        message: error instanceof Error ? error.message : "Registry action failed",
      });
    }
  });

  // Ensure disappeared IDs are soft-deleted after repairs.
  scope.files.forEach((file) => {
    const before = new Set(
      (currentInventories.get(file.filePath) ?? [])
        .map((node) => node.nodeId)
        .filter((nodeId): nodeId is string => Boolean(nodeId)),
    );
    const after = new Set(
      (repairedInventoriesByFile.get(file.filePath) ?? [])
        .map((node) => node.nodeId)
        .filter((nodeId): nodeId is string => Boolean(nodeId)),
    );

    before.forEach((nodeId) => {
      if (!after.has(nodeId)) {
        registryManager.softDelete(nodeId, file.filePath);
      }
    });
  });

  // STEP 7 — Generate updated code per file
  const updatedFiles: Array<{ filePath: string; code: string; ast: t.File }> = [];
  repairedAsts.forEach((value, filePath) => {
    const code = generate(value.ast, {}, value.originalContent).code;
    if (code !== value.originalContent) {
      updatedFiles.push({ filePath, code, ast: value.ast });
    }
  });

  // Refresh inventory cache with repaired latest state.
  repairedInventoriesByFile.forEach((inventory, filePath) => {
    previousInventories.set(filePath, inventory);
  });

  const repairActionCount = actions.filter(
    (action) => action.type !== "id-preserved",
  ).length;

  const status: ReconciliationResult["status"] =
    errors.length > 0 ? "failed" : repairActionCount > 0 ? "repaired" : "clean";

  return {
    status,
    report: {
      trigger: scope.trigger,
      timestamp,
      filesProcessed,
      actions,
      errors,
    },
    updatedFiles,
  };
};
