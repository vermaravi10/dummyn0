import fs from "fs";

const tokens = JSON.parse(
  fs.readFileSync("tokens/dev-tokens.json", "utf-8")
);

const light = [];
const dark = [];

function walk(obj, path = []) {
  Object.entries(obj).forEach(([key, val]) => {
    if (val?.light && val?.dark) {
      const cssName =
        "--" +
        [...path, key]
          .join("-")
          .replace(/_/g, "-");

      light.push(`${cssName}: ${val.light};`);
      dark.push(`${cssName}: ${val.dark};`);
    } else if (typeof val === "object") {
      walk(val, [...path, key]);
    }
  });
}

walk(tokens);

const css = `
:root {
  ${light.join("\n  ")}
}

[data-theme="dark"] {
  ${dark.join("\n  ")}
}
`;

fs.writeFileSync("tokens/design-token.css", css.trim());
console.log("design-tokens.css generated from dev-tokens.json");
