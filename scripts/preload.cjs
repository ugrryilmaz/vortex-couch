// Electron sandbox preloads cannot require relative files. Package isolated closures.
const fs = require("node:fs");
const path = require("node:path");
const files = ["auth", "keyboard", "inline", "surface", "pad"].map(
  (name) =>
    "(() => {\n" +
    fs.readFileSync(path.resolve("desktop", name + ".cjs"), "utf8") +
    "\n})();",
);
const local = process.argv.includes("--local-test");
if (local)
  files.push(
    "(()=>{\n" +
      fs.readFileSync("scripts/local-observer.cjs", "utf8") +
      "\n})();",
  );
fs.writeFileSync(
  local ? "dist/remote-local.cjs" : "dist/remote.cjs",
  `if (process.isMainFrame && ['https://www.pokemon-vortex.com','https://pokemon-vortex.com'].includes(location.origin)) {\n${files.join("\n")}\n}\n`,
);
