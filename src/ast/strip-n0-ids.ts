import generate from "@babel/generator";
import * as parser from "@babel/parser";
import traverse from "@babel/traverse";
import * as t from "@babel/types";

const shouldStripForFile = (path: string): boolean => {
  const ext = path.split(".").pop()?.toLowerCase();
  return ext === "tsx" || ext === "jsx" || ext === "ts" || ext === "js";
};

export const stripN0IdsFromCode = (path: string, code: string): string => {
  if (!code || !shouldStripForFile(path)) {
    return code;
  }

  try {
    const ast = parser.parse(code, {
      sourceType: "module",
      plugins: ["typescript", "jsx"],
    });

    traverse(ast, {
      JSXOpeningElement(openingPath) {
        openingPath.node.attributes = openingPath.node.attributes.filter(
          (attr) =>
            !(
              t.isJSXAttribute(attr) &&
              t.isJSXIdentifier(attr.name) &&
              (attr.name.name === "data-n0-id" ||
                attr.name.name === "data-n0-noneditable")
            ),
        );
      },
    });

    return generate(ast, {}, code).code;
  } catch {
    return code;
  }
};

