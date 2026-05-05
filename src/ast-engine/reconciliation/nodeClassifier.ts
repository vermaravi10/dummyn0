import { NodeClassification, NodeInventory } from "./types";
import { buildFingerprint } from "./nodeInventory";

const isClassifiedFingerprint = (
  classifiedFingerprints: Set<string>,
  node: NodeInventory,
): boolean => {
  return classifiedFingerprints.has(buildFingerprint(node));
};

const findInOtherFiles = (
  nodeId: string,
  allProjectInventories: Map<string, NodeInventory[]>,
  filePath: string,
): NodeInventory | null => {
  for (const [path, inventory] of allProjectInventories.entries()) {
    if (path === filePath) continue;
    const match = inventory.find((item) => item.nodeId === nodeId);
    if (match) return match;
  }
  return null;
};

export const classifyNodes = (
  currentInventory: NodeInventory[],
  incomingInventory: NodeInventory[],
  allProjectInventories: Map<string, NodeInventory[]>,
  filePath: string,
): NodeClassification[] => {
  const classifications: NodeClassification[] = [];
  const classifiedFingerprints = new Set<string>();

  const incomingById = new Map<string, NodeInventory[]>();
  incomingInventory.forEach((node) => {
    if (!node.nodeId) return;
    const bucket = incomingById.get(node.nodeId) ?? [];
    bucket.push(node);
    incomingById.set(node.nodeId, bucket);
  });

  // STEP 1 — Duplicate detection
  for (const [nodeId, nodes] of incomingById.entries()) {
    if (nodes.length <= 1) continue;

    const sorted = [...nodes].sort((a, b) => a.position - b.position);
    const [keepNode, ...regenerateNodes] = sorted;

    classifications.push({
      type: "duplicate",
      nodeId,
      keepPath: null,
      regeneratePaths: [],
      keepFingerprint: buildFingerprint(keepNode),
      regenerateFingerprints: regenerateNodes.map((node) => buildFingerprint(node)),
    });

    sorted.forEach((node) => classifiedFingerprints.add(buildFingerprint(node)));
  }

  // STEP 2 — Cross-file detection
  incomingInventory.forEach((node) => {
    if (!node.nodeId || isClassifiedFingerprint(classifiedFingerprints, node)) {
      return;
    }

    const existsInCurrentFileBefore = currentInventory.some(
      (currentNode) => currentNode.nodeId === node.nodeId,
    );

    // If this node already belongs to this file's previous inventory, it should
    // remain preserved here. Cross-file checks should not force foreign regen.
    if (existsInCurrentFileBefore) {
      return;
    }

    const externalMatch = findInOtherFiles(node.nodeId, allProjectInventories, filePath);
    if (!externalMatch) return;

    if (!existsInCurrentFileBefore) {
      classifications.push({
        type: "moved",
        nodeId: node.nodeId,
        fromFile: externalMatch.filePath,
        toFile: filePath,
      });
    } else {
      classifications.push({
        type: "foreign",
        nodeId: node.nodeId,
        node,
      });
    }

    classifiedFingerprints.add(buildFingerprint(node));
  });

  // Structural fingerprint fallback when IDs are stripped in incoming file.
  const hasAnyIncomingId = incomingInventory.some((node) => Boolean(node.nodeId));
  if (!hasAnyIncomingId && incomingInventory.length > 0 && currentInventory.length > 0) {
    const currentByFingerprint = new Map<string, NodeInventory[]>();
    currentInventory.forEach((node) => {
      const fp = buildFingerprint(node);
      const bucket = currentByFingerprint.get(fp) ?? [];
      bucket.push(node);
      currentByFingerprint.set(fp, bucket);
    });

    incomingInventory.forEach((node) => {
      if (isClassifiedFingerprint(classifiedFingerprints, node)) return;
      const fp = buildFingerprint(node);
      const candidates = currentByFingerprint.get(fp) ?? [];
      if (candidates.length === 1 && candidates[0].nodeId) {
        classifications.push({ type: "preserved", nodeId: candidates[0].nodeId });
      } else {
        classifications.push({ type: "new", node });
      }
      classifiedFingerprints.add(fp);
    });
  }

  // STEP 3 — Classify remaining nodes
  incomingInventory.forEach((node) => {
    if (isClassifiedFingerprint(classifiedFingerprints, node)) return;

    if (!node.nodeId) {
      classifications.push({ type: "new", node });
      classifiedFingerprints.add(buildFingerprint(node));
      return;
    }

    const inCurrent = currentInventory.some(
      (currentNode) => currentNode.nodeId === node.nodeId,
    );

    if (inCurrent) {
      classifications.push({ type: "preserved", nodeId: node.nodeId });
    } else {
      classifications.push({ type: "foreign", nodeId: node.nodeId, node });
    }

    classifiedFingerprints.add(buildFingerprint(node));
  });

  // STEP 4 — Detect deleted nodes
  const incomingIds = new Set(
    incomingInventory
      .map((node) => node.nodeId)
      .filter((nodeId): nodeId is string => Boolean(nodeId)),
  );

  currentInventory.forEach((node) => {
    if (!node.nodeId) return;
    if (incomingIds.has(node.nodeId)) return;

    const movedElsewhere = Array.from(allProjectInventories.entries()).some(
      ([path, inventory]) =>
        path !== filePath && inventory.some((item) => item.nodeId === node.nodeId),
    );

    if (!movedElsewhere) {
      classifications.push({
        type: "deleted",
        nodeId: node.nodeId,
        filePath,
      });
    }
  });

  // STEP 5 — Detect reordered nodes
  const currentPositionById = new Map<string, number>();
  currentInventory.forEach((node) => {
    if (!node.nodeId) return;
    currentPositionById.set(node.nodeId, node.position);
  });

  incomingInventory.forEach((node) => {
    if (!node.nodeId) return;
    const oldPosition = currentPositionById.get(node.nodeId);
    if (oldPosition === undefined) return;
    if (oldPosition < 0) return;
    if (oldPosition === node.position) return;

    classifications.push({
      type: "reordered",
      nodeId: node.nodeId,
      oldPosition,
      newPosition: node.position,
    });
  });

  return classifications;
};

