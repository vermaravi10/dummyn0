import traverse from "@babel/traverse";
import * as t from "@babel/types";

export type N0Meta = {
  id?: string;
  version?: number;
  transformed?: boolean;
  parentType?: string | null;
};

const hasDataN0Id = (attributes: t.JSXAttribute[] | t.JSXSpreadAttribute[]) =>
  attributes.some(
    (attr) =>
      t.isJSXAttribute(attr) &&
      t.isJSXIdentifier(attr.name) &&
      attr.name.name === "data-n0-id",
  );

const buildDataN0IdAttribute = (nodeId: string) =>
  t.jsxAttribute(t.jsxIdentifier("data-n0-id"), t.stringLiteral(nodeId));

// Injects data-n0-id into JSXOpeningElement nodes when missing.
export const injectJsxNodeIds = (ast: t.File) => {
  const injectedNodes: Array<{ id: string; type: string; meta: N0Meta }> = [];

  traverse(ast, {
    JSXOpeningElement(path: any) {
      const {node} = path;

      // Fragments (<></>) are represented as JSXFragment nodes, not JSXOpeningElement.
      // So we only handle JSXOpeningElement here and skip if already present.
      if (hasDataN0Id(node.attributes)) return;

      const meta = (node as { _n0Meta?: N0Meta })._n0Meta;
      const nodeId = meta?.id;
      if (!nodeId) return;

      // Preserve existing attributes and IDs: we only append a new attribute.
      node.attributes.push(buildDataN0IdAttribute(nodeId));
      injectedNodes.push({
        id: nodeId,
        type: node.type,
        meta: meta ?? {},
      });
    },
  });

  return injectedNodes;
};
