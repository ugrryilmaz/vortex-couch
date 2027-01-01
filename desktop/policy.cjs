const origin = "https://www.pokemon-vortex.com";
function allowed(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      [origin, "https://pokemon-vortex.com"].includes(u.origin) &&
      !u.username &&
      !u.password
    );
  } catch {
    return false;
  }
}
const routes = require("./routes.json");
function destination(name) {
  return Object.hasOwn(routes, name) ? origin + routes[name] : null;
}
function isMap(url) {
  return (
    allowed(url) && ["/map/live", "/map/live/"].includes(new URL(url).pathname)
  );
}
module.exports = { allowed, destination, isMap };
function login(url) {
  return [origin + "/", origin + "/login", origin + "/login/"].includes(url);
}
function logout(url) {
  return (
    allowed(url) && /^\/(?:logout|sign-out)\/?$/i.test(new URL(url).pathname)
  );
}
module.exports.login = login;
module.exports.logout = logout;
