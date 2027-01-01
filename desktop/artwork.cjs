const fs = require("node:fs"),
  path = require("node:path");

const limit = 3 * 1024 * 1024;
const png = Buffer.from("89504e470d0a1a0a", "hex");
function matchesImage(bytes, type) {
  if (type === "png") return bytes.subarray(0, 8).equals(png);
  if (type === "jpeg")
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return (
    bytes.toString("latin1", 0, 4) === "RIFF" &&
    bytes.toString("latin1", 8, 12) === "WEBP"
  );
}

function regularImage(stat) {
  return (
    stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= limit
  );
}

function openArt(root) {
  const files = new Map();
  // Only paths discovered here can reach the filesystem. IPC keys are opaque.
  for (const group of ["Pokemon", "Items"]) {
    const folder = path.join(root, group);
    try {
      if (!path.isAbsolute(root) || !fs.lstatSync(root).isDirectory()) break;
      if (!fs.lstatSync(folder).isDirectory()) continue;
      for (const name of fs.readdirSync(folder).sort()) {
        const ext = path.extname(name);
        if (!/^\.(png|webp|jpe?g)$/i.test(ext)) continue;
        const stem = path
          .basename(name, ext)
          .normalize("NFD")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
        const key = group.toLowerCase() + "/" + stem;
        if (!stem || files.has(key)) continue;
        const file = path.join(folder, name);
        const stat = fs.lstatSync(file, { throwIfNoEntry: false });
        if (!stat || !regularImage(stat)) continue;
        const type = ext.slice(1).toLowerCase().replace(/^jpg$/, "jpeg");
        files.set(key, { folder, file, type, dev: stat.dev, ino: stat.ino });
      }
    } catch {
      // Both folders are optional.
    }
  }

  async function read(key) {
    const entry = files.get(key);
    if (!entry) return null;
    let handle;
    try {
      // Reject links or replacement files introduced since the initial scan.
      for (const dir of [root, entry.folder])
        if (!(await fs.promises.lstat(dir)).isDirectory()) return null;
      if (!(await fs.promises.lstat(entry.file)).isFile()) return null;
      const { O_RDONLY, O_NOFOLLOW, O_NONBLOCK } = fs.constants;
      handle = await fs.promises.open(
        entry.file,
        O_RDONLY | O_NOFOLLOW | O_NONBLOCK,
      );
      const stat = await handle.stat();
      if (
        !regularImage(stat) ||
        stat.dev !== entry.dev ||
        stat.ino !== entry.ino
      )
        return null;
      const bytes = Buffer.alloc(stat.size);
      const { bytesRead } = await handle.read(bytes);
      if (bytesRead !== stat.size || !matchesImage(bytes, entry.type))
        return null;
      return "data:image/" + entry.type + ";base64," + bytes.toString("base64");
    } catch {
      return null;
    } finally {
      if (handle) await handle.close().catch(() => {});
    }
  }
  return { list: () => [...files.keys()], read };
}

module.exports = { openArt };
