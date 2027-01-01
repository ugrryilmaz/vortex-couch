const { test } = require("node:test");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { createAccount } = require("../desktop/account.cjs");
const { login, logout } = require("../desktop/policy.cjs");
const fake = { username: "Only a fixture", password: "Never a real password" };
test("recognize the exact sign-in page and logout routes", () => {
  const origin = "https://www.pokemon-vortex.com";
  for (const route of ["/", "/login/", "/login"])
    assert.ok(login(origin + route));
  for (const route of [
    "/login/?target=bad",
    "/profile/",
    "/login-auth/",
    "/signup/",
  ])
    assert.equal(login(origin + route), false);
  assert.equal(
    login("https://www.pokemon-vortex.com.example.com/login/"),
    false,
  );
  assert.ok(logout(origin + "/logout/"));
  assert.equal(logout(origin + "/logout/extra"), false);
});
test("provider required, save after confirmation only, restart, one attempt, sign out", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vc-account-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const disabled = createAccount(dir, null);
  assert.equal(await disabled.init(), false);
  assert.equal(disabled.stage(fake), false);
  assert.equal(disabled.has, false);
  const provider = {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (data) => {
      assert.deepEqual(JSON.parse(data), fake);
      return Buffer.from("OS-encrypted mock");
    },
    decryptStringAsync: async (bytes) => {
      assert.equal(bytes.toString(), "OS-encrypted mock");
      return { result: JSON.stringify(fake) };
    },
  };
  const first = createAccount(dir, provider);
  await first.init();
  first.stage(fake);
  assert.equal(first.has, false);
  first.cancel();
  await first.confirm();
  assert.equal(first.has, false);
  first.stage(fake);
  await first.confirm();
  assert.equal(first.has, true);
  const second = createAccount(dir, provider);
  await second.init();
  assert.deepEqual(await second.once(), fake);
  assert.equal(await second.once(), null);
  second.clear();
  assert.equal(second.has, false);
  assert.equal(await second.once(), null);
  assert.deepEqual(fs.readdirSync(dir), []);
});
test("a late encryption result cannot undo a logout", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vc-cancel-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let release;
  const a = createAccount(dir, {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: () => new Promise((r) => (release = r)),
  });
  await a.init();
  a.stage(fake);
  const done = a.confirm();
  a.clear();
  release(Buffer.from("discard"));
  await done;
  assert.equal(a.has, false);
});
