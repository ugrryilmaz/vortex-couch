// The shell never receives account data. Only an OS-encrypted blob may reach disk.
// A pending manual submission is committed only after an authenticated page marker.
const fs = require("node:fs"),
  path = require("node:path");
function createAccount(directory, storage) {
  const file = path.join(directory, "automatic-sign-in.bin");
  const temp = file + ".new";
  let pending = null,
    version = 0,
    attempted = false,
    confirmed = false;
  function valid(data) {
    return (
      data &&
      ["username", "password"].every(
        (k) =>
          typeof data[k] === "string" &&
          data[k].length > 0 &&
          data[k].length <= 4096,
      )
    );
  }
  const account = {
    ready: false,
    get has() {
      return fs.existsSync(file);
    },
    async init() {
      try {
        account.ready = !!(
          storage && (await storage.isAsyncEncryptionAvailable())
        );
      } catch {
        account.ready = false;
      }
      return account.ready;
    },
    stage(data) {
      if (!account.ready || !valid(data)) return false;
      const { username, password } = data;
      version++;
      confirmed = false;
      // Never log storage exceptions or form contents.
      pending = storage
        .encryptStringAsync(JSON.stringify({ username, password }))
        .catch(() => null);
      return true;
    },
    async confirm() {
      if (confirmed) return;
      confirmed = true;
      const id = version;
      const data = pending;
      pending = null;
      if (!data) return;
      const blob = await data;
      if (id !== version) return;
      if (!Buffer.isBuffer(blob) || !blob.length)
        throw Error("Encryption failed");
      try {
        fs.writeFileSync(temp, blob, { mode: 0o600 });
        fs.renameSync(temp, file);
        attempted = false;
      } finally {
        fs.rmSync(temp, { force: true });
      }
    },
    async once() {
      if (!account.ready || !account.has || attempted || pending) return null;
      attempted = true;
      const id = version;
      const { result } = await storage.decryptStringAsync(
        fs.readFileSync(file),
      );
      if (version !== id) return null;
      const parsed = JSON.parse(result);
      return valid(parsed)
        ? { username: parsed.username, password: parsed.password }
        : null;
    },
    cancel() {
      version++;
      if (pending) attempted = true;
      pending = null;
    },
    clear() {
      account.cancel();
      attempted = true;
      fs.rmSync(file, { force: true });
      fs.rmSync(temp, { force: true });
    },
  };
  return account;
}
module.exports = { createAccount };
