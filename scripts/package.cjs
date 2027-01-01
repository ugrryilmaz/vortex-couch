// Stage the production app alongside the stock x64 Electron runtime.
const fs = require("node:fs"),
  path = require("node:path");
const runtime = process.env.VC_RUNTIME || path.dirname(require("electron"));
if (!fs.existsSync(path.join(runtime, "electron.exe")))
  throw Error(
    "Run on Windows x64 with the npm Electron runtime, or set VC_RUNTIME to an extracted Windows x64 Electron distribution.",
  );
const out = path.resolve("release/VortexCouch");
const stage = path.resolve("release/staging");
async function pack() {
  const { createPackage } = await import("@electron/asar");
  for (const dir of [out, stage])
    fs.rmSync(dir, { force: true, recursive: true });
  fs.cpSync(runtime, out, { recursive: true });
  fs.renameSync(
    path.join(out, "electron.exe"),
    path.join(out, "VortexCouch.exe"),
  );
  fs.rmSync(path.join(out, "resources/default_app.asar"), { force: true });
  fs.mkdirSync(stage, { recursive: true });
  for (const input of ["desktop", "dist", "package.json"])
    fs.cpSync(input, path.join(stage, input), { recursive: true });
  await createPackage(stage, path.join(out, "resources/app.asar"));
  const notices = [
    "react",
    "react-dom",
    "lucide-react",
    "scheduler",
    "@fontsource/manrope",
    "@fontsource/barlow-condensed",
  ].map(
    (n) =>
      n +
      "\n" +
      fs.readFileSync(path.join("node_modules", n, "LICENSE"), "utf8"),
  );
  fs.writeFileSync(path.join(out, "ThirdParty.txt"), notices.join("\n\n"));
  for (const folder of ["Pokemon", "Items"])
    fs.mkdirSync(path.join(out, "Artwork", folder), { recursive: true });
  fs.copyFileSync("Artwork/README.txt", path.join(out, "Artwork/README.txt"));
  for (const file of ["Cover.png", "VortexCouch.ico"])
    fs.copyFileSync(path.join(__dirname, "branding", file), path.join(out, file));
  fs.copyFileSync("START-HERE.txt", path.join(out, "START-HERE.txt"));
  console.log(out);
}
pack().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
