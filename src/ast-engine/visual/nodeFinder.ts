import traverse, { NodePath } from "@babel/traverse";
import * as t from "@babel/types";

export const findNodeById = (
  ast: t.File,
  nodeId: string,
): NodePath<t.JSXOpeningElement> | null => {
  let found: NodePath<t.JSXOpeningElement> | null = null;

  traverse(ast, {
    JSXOpeningElement(path) {
      const attrs = path.node.attributes || [];
      const explicitId = attrs.find(
        (attr) =>
          t.isJSXAttribute(attr) &&
          t.isJSXIdentifier(attr.name) &&
          attr.name.name === "data-n0-id" &&
          t.isStringLiteral(attr.value),
      ) as t.JSXAttribute | undefined;

      if (
        explicitId &&
        t.isStringLiteral(explicitId.value) &&
        explicitId.value.value === nodeId
      ) {
        found = path;
        path.stop();
        return;
      }

      const meta = (path.node as { _n0Meta?: { id?: string } })._n0Meta;
      if (meta?.id === nodeId) {
        found = path;
        path.stop();
      }
    },
  });

  return found;
};
