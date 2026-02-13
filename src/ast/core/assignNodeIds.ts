import traverse from "@babel/traverse";
import { generateDeterministicId } from "./idStrategy";

export function assignNodeIds(ast: any) {
  traverse(ast, {
    enter(path: any) {
      const {node} = path;

      if (!node._n0Meta) {
        node._n0Meta = {
          id: generateDeterministicId(
            node.type,
            node.start,
            node.end,
            path.parent?.type,
          ),
          version: 1,
          transformed: false,
          parentType: path.parent?.type ?? null,
        };
      }
    },
  });

  return ast;
}
