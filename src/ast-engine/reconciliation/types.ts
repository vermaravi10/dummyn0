import { NodePath } from "@babel/traverse";
import * as t from "@babel/types";

export type NodeInventory = {
  nodeId: string | null;
  filePath: string;
  tag: string;
  parentTag: string | null;
  childCount: number;
  textContent: string | null;
  position: number;
};

export type ReconciliationTrigger = "visual" | "manual" | "ai";

export type ReconciliationScope = {
  trigger: ReconciliationTrigger;
  files: Array<{ filePath: string; content: string; ast: t.File }>;
};

export type NodeClassification =
  | { type: "preserved"; nodeId: string }
  | { type: "new"; node: NodeInventory }
  | {
      type: "duplicate";
      nodeId: string;
      keepPath: NodePath<t.JSXOpeningElement> | null;
      regeneratePaths: Array<NodePath<t.JSXOpeningElement>>;
      keepFingerprint: string;
      regenerateFingerprints: string[];
    }
  | { type: "foreign"; nodeId: string; node: NodeInventory }
  | { type: "deleted"; nodeId: string; filePath: string }
  | { type: "moved"; nodeId: string; fromFile: string; toFile: string }
  | {
      type: "reordered";
      nodeId: string;
      oldPosition: number;
      newPosition: number;
    };

export type ReconciliationAction = {
  type:
    | "id-injected"
    | "id-regenerated"
    | "id-preserved"
    | "node-soft-deleted"
    | "registry-updated"
    | "cross-file-moved";
  nodeId: string;
  filePath: string;
  detail?: string;
};

export type ReconciliationError = {
  type: "parse-failed" | "node-not-found" | "registry-sync-failed";
  filePath: string;
  message: string;
};

export type ReconciliationReport = {
  trigger: ReconciliationTrigger;
  timestamp: number;
  filesProcessed: string[];
  actions: ReconciliationAction[];
  errors: ReconciliationError[];
};

export type ReconciliationResult = {
  status: "clean" | "repaired" | "failed";
  report: ReconciliationReport;
  updatedFiles: Array<{ filePath: string; code: string; ast: t.File }>;
};

export type InMemoryRegistryEntry = {
  nodeId: string;
  filePath: string;
  tag: string;
  parentTag: string | null;
  childCount: number;
  lastSeenAt: number;
  deletedAt: number | null;
};

