// Only the live map and the locally styled sign-in form can take remote focus.
const { ipcRenderer: ipc } = require("electron");
const send = (...args) => ipc.send("pad", ...args);
const onMap = () => ["/map/live", "/map/live/"].includes(location.pathname);
let ready = false;
function inspect() {
  const visible = (el) =>
    el &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility !== "hidden";
  const map =
    onMap() &&
    ![
      ...document.querySelectorAll(
        "input[type=password],#battleForm,#attackSelection,#battleScene,#ajax [name=attack]",
      ),
    ].some(visible) &&
    [
      ...document.querySelectorAll(
        "canvas, #map, #game-container, #map-container, #gameContainer, #game, [data-world-map]",
      ),
    ].some((el) => {
      const r = el.getBoundingClientRect();
      return visible(el) && r.width >= 240 && r.height >= 160;
    });
  if (ready !== map) {
    ready = map;
    ipc.send("map-ready", ready);
  }
}
ipc.on("inspect", () => {
  ready = false;
  inspect();
});
let active = false,
  nativeMap = true,
  previous = null,
  held = new Set(),
  raf = 0;
function release() {
  for (const key of held) send("up", key);
  held.clear();
  previous = null;
}
ipc.on("pause", () => {
  active = false;
  release();
  cancelAnimationFrame(raf);
});
ipc.on("activate", (_, mode) => {
  nativeMap = mode === "native";
  release();
  active = true;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
});
window.addEventListener("blur", release);
window.addEventListener(
  "keydown",
  (e) => {
    if (
      e.key === "Escape" &&
      !e.repeat &&
      document.documentElement.classList.contains("vc-auth") &&
      !document.documentElement.classList.contains("vc-osk")
    ) {
      e.preventDefault();
      send("home");
    }
  },
  true,
);
function frame() {
  if (!active) return;
  raf = requestAnimationFrame(frame);
  if (!document.hasFocus()) return;
  const pad = Array.from(navigator.getGamepads()).find(
    (p) => p && p.mapping === "standard",
  );
  if (!pad) {
    if (previous) release();
    return;
  }
  const buttons = pad.buttons.map((b) => b.pressed);
  const [lx, ly] = pad.axes;
  if (document.documentElement.classList.contains("vc-auth")) {
    if (Math.abs(lx) > Math.abs(ly) && Math.abs(lx) > 0.62)
      buttons[lx < 0 ? 14 : 15] = true;
    else if (Math.abs(ly) > 0.62) buttons[ly < 0 ? 12 : 13] = true;
  }
  if (!previous) {
    previous = buttons;
    return;
  }
  const fire = buttons.map((b, i) => b && !previous[i]);
  previous = buttons;
  if (
    fire[9] ||
    (!onMap() &&
      fire[1] &&
      !document.documentElement.classList.contains("vc-osk"))
  ) {
    release();
    send("home");
    return;
  }
  if (fire[8]) send("fullscreen");
  if (document.documentElement.classList.contains("vc-auth")) {
    const control = (detail) =>
      window.dispatchEvent(new CustomEvent("vc-control", { detail }));
    if (document.documentElement.classList.contains("vc-osk")) {
      const key = [
        "cross",
        "back",
        "erase",
        "shift",
        "symbols",
        "next",
        "",
        "",
        "",
        "",
        "",
        "",
        "up",
        "down",
        "left",
        "right",
      ].find((v, i) => v && fire[i]);
      if (key) control(key);
      return;
    }
    const fields = [".vc-username", ".vc-password", ".vc-submit"]
      .map((x) => document.querySelector(x))
      .filter((el) => el && !el.disabled);
    const idx = fields.indexOf(document.activeElement);
    if (fire[12] || fire[13])
      fields[
        (idx + (fire[12] ? -1 : 1) + fields.length) % fields.length
      ]?.focus();
    if (fire[0]) {
      if (fields[idx]?.classList.contains("vc-submit")) send("submit");
      else {
        if (idx === -1) fields[0]?.focus();
        control("cross");
      }
    }
    return;
  }
  if (!onMap() || nativeMap) return;
  const [x, y] = pad.axes;
  const dirs = [
    y < -0.52 || buttons[12],
    y > 0.52 || buttons[13],
    x < -0.52 || buttons[14],
    x > 0.52 || buttons[15],
    buttons[0],
  ];
  ["W", "S", "A", "D", "Space"].forEach((key, i) => {
    if (dirs[i] && !held.has(key)) {
      held.add(key);
      send("down", key);
    } else if (!dirs[i] && held.delete(key)) send("up", key);
  });
}
window.addEventListener(
  "DOMContentLoaded",
  () => {
    inspect();
    let queued = false;
    const check = () => {
      if ((!ready && !onMap()) || queued) return;
      queued = true;
      queueMicrotask(() => {
        queued = false;
        inspect();
      });
    };
    new MutationObserver(check).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "width", "height"],
    });
    window.addEventListener("resize", check);
    window.addEventListener("pageshow", check);
    setInterval(() => {
      if (onMap() && !ready) inspect();
    }, 750);
  },
  { once: true },
);
