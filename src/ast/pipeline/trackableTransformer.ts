import { markNodeTransformed } from "../core/transformationTracker";

export type AstTransformer = (ast: any) => void;

type TrackerHelpers = {
  markTransformed: (node: any) => void;
};

// Wraps a transformer so it can mark transformed nodes and keep IDs intact.
export const trackableTransformer = (
  transformationName: string,
  transformer: (ast: any, helpers: TrackerHelpers) => void,
): AstTransformer => {
  return (ast: any) => {
    transformer(ast, {
      markTransformed: (node) => markNodeTransformed(node, transformationName),
    });
  };
};
