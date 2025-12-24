import fs from "fs";
//to parse the figma design token dump
const raw = JSON.parse(
  fs.readFileSync("tokens/DesignSytem(n0).json", "utf-8")
);

const colors =
  raw.collections["Properties Theme Engine"].variables.colors;

const output = {
  color: {}
};

function setNested(obj, path, value) {
  let curr = obj;
  path.forEach((key, index) => {
    if (index === path.length - 1) {
      curr[key] = value;
    } else {
      curr[key] = curr[key] || {};
      curr = curr[key];
    }
  });
}

colors.forEach(token => {
  const parts = token.token.split("-"); 
  const category = parts[0];
  const name = parts.slice(3).join("-"); 

  if (!output.color[category]) {
    output.color[category] = {};
  }

  setNested(
    output.color[category],
    [name.replace(/-/g, "_")],
    {
      light: token.values?.Light,
      dark: token.values?.Dark ?? token.values?.Light
    }
  );
});

fs.writeFileSync(
  "tokens/dev-tokens.json",
  JSON.stringify(output, null, 2)
);

console.log("dev-tokens.json generated");
