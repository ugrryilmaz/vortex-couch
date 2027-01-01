const test = require("node:test"),
  assert = require("node:assert/strict");
const { allowed, destination } = require("../desktop/policy.cjs");
test("every menu destination stays on Vortex", () => {
  for (const key of Object.keys(require("../desktop/routes.json")))
    assert.ok(allowed(destination(key)));
  assert.equal(
    destination("Explore"),
    "https://www.pokemon-vortex.com/map/live",
  );
  assert.equal(destination("constructor"), null);
});
test("reject lookalikes, credentials, alternate ports and non-https", () => {
  for (const u of [
    "file:///test",
    "https://pokemon-vortex.com.example.org",
    "https://www.pokemon-vortex.com@invalid.example",
    "https://abc@pokemon-vortex.com",
    "http://pokemon-vortex.com",
    "https://pokemon-vortex.com:8080",
    "javascript:void(0)",
    "blob:https://www.pokemon-vortex.com/foo",
    "bad",
  ])
    assert.equal(allowed(u), false);
});
test("only the Explore world accepts native map content", () => {
  const { isMap } = require("../desktop/policy.cjs");
  assert.ok(isMap(destination("Explore")));
  assert.ok(isMap(destination("Explore") + "/?region=1"));
  for (const u of [
    "/wildbattle/",
    "/map/",
    "/map/live/battle/",
    "/dashboard",
    "/map/lives",
    "/login/",
  ])
    assert.equal(isMap("https://www.pokemon-vortex.com" + u), false);
  assert.equal(isMap("https://bad.invalid/map/live"), false);
});
