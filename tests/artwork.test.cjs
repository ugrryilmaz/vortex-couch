const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { openArt } = require("../desktop/artwork.cjs");

const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vc-art-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const root = path.join(dir, "Artwork");
  fs.mkdirSync(path.join(root, "Pokemon"), { recursive: true });
  return root;
}

test("local artwork uses normalized keys and a single directory scan", async (t) => {
  const root = fixture(t);
  fs.mkdirSync(path.join(root, "Items"));
  fs.writeFileSync(path.join(root, "Pokemon", "Flabébé.PNG"), pixel);
  fs.writeFileSync(path.join(root, "Items", "Rare Candy.png"), pixel);
  const art = openArt(root);
  fs.writeFileSync(path.join(root, "Items", "Late.png"), pixel);
  assert.deepEqual(art.list().sort(), ["items/rarecandy", "pokemon/flabebe"]);
  for (const key of art.list())
    assert.equal(
      await art.read(key),
      "data:image/png;base64," + pixel.toString("base64"),
    );
  assert.equal(await art.read("items/late"), null);
});

test("missing folders, unsupported files, forged keys and oversized files fail closed", async (t) => {
  const root = fixture(t);
  const dir = path.join(root, "Pokemon");
  assert.deepEqual(openArt(path.join(root, "missing")).list(), []);
  fs.writeFileSync(path.join(dir, "note.svg"), "<svg/>");
  fs.writeFileSync(path.join(dir, "fake.jpg"), pixel);
  fs.writeFileSync(
    path.join(dir, "huge.webp"),
    Buffer.alloc(3 * 1024 * 1024 + 1),
  );
  fs.writeFileSync(path.join(dir, "ok.png"), pixel);
  const art = openArt(root);
  for (const key of [
    "pokemon/note",
    "pokemon/huge",
    "pokemon/fake",
    "pokemon/../Pokemon/ok.png",
    path.join(dir, "ok.png"),
    null,
    {},
  ])
    assert.equal(await art.read(key), null);
  fs.truncateSync(path.join(dir, "ok.png"), 3 * 1024 * 1024 + 1);
  assert.equal(await art.read("pokemon/ok"), null);
});

test(
  "links cannot redirect artwork reads before or after indexing",
  { skip: process.platform === "win32" },
  async (t) => {
    const root = fixture(t);
    const source = path.join(root, "..", "private.png");
    const target = path.join(root, "Pokemon", "test.png");
    fs.writeFileSync(source, pixel);
    fs.writeFileSync(target, pixel);
    fs.symlinkSync(source, path.join(root, "Pokemon", "alias.png"));
    fs.symlinkSync(path.dirname(source), path.join(root, "Items"), "dir");
    const art = openArt(root);
    assert.deepEqual(art.list(), ["pokemon/test"]);
    fs.unlinkSync(target);
    fs.symlinkSync(source, target);
    assert.equal(await art.read("pokemon/test"), null);
  },
);
