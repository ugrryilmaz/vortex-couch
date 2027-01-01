// Bundle the already staged Windows runtime and production app in one launcher.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const { version } = require("../package.json");
const payload = path.resolve("release/VortexCouch");
if (!/^\d+\.\d+\.\d+$/.test(version))
  throw Error("Expected a numeric release version");
const build = createHash("sha256")
  .update(fs.readFileSync(path.join(payload, "resources/app.asar")))
  .digest("hex")
  .slice(0, 12);
const windows = process.platform === "win32";
const nsis =
  process.env.MAKENSIS ||
  [process.env["ProgramFiles(x86)"], process.env.ProgramFiles]
    .filter(Boolean)
    .map((dir) => path.join(dir, "NSIS", "makensis.exe"))
    .find((p) => fs.existsSync(p)) ||
  "makensis";
const opt = windows ? "/D" : "-D";
execFileSync(
  nsis,
  [opt + "VC_VERSION=" + version, opt + "VC_BUILD=" + build, "launcher.nsi"],
  { cwd: __dirname, stdio: "inherit" },
);
