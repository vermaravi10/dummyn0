export type TransformationRecord = {
  nodeId: string;
  nodeType: string;
  transformation: string;
  parentType: string | null;
  timestamp: string;
};

const transformationLog: TransformationRecord[] = [];

const ensureMeta = (node: any) => {
  if (!node._n0Meta) {
    node._n0Meta = {
      id: "unknown",
      version: 0,
      transformed: false,
      parentType: null,
    };
  }
  return node._n0Meta as {
    id: string;
    version: number;
    transformed: boolean;
    parentType: string | null;
  };
};

export const markNodeTransformed = (node: any, transformationName: string) => {
  if (!node || typeof node !== "object") return;

  const meta = ensureMeta(node);
  meta.transformed = true;
  meta.version = (meta.version ?? 0) + 1;

  transformationLog.push({
    nodeId: meta.id ?? "unknown",
    nodeType: node.type ?? "Unknown",
    transformation: transformationName,
    parentType: meta.parentType ?? null,
    timestamp: new Date().toISOString(),
  });
};

export const getTransformationLog = () => [...transformationLog];

export const resetTransformationLog = () => {
  transformationLog.length = 0;
};
