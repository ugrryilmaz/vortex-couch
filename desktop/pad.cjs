// Only the live map and the locally styled sign-in form can take remote focus.
const { ipcRenderer: ipc } = require("electron");
const send = (...args) => ipc.send("pad", ...args);
const onMap = () => ["/map/live", "/map/live/"].includes(location.pathname);
let ready = false;
const areaControls = createAreaControls({
  enabled: () => active && ready && onMap() && document.hasFocus(),
  send,
});
function inspect() {
  const visible = (el) =>
    el &&
    el.getClientRects().length > 0 &&
    getComputedStyle(el).visibility !== "hidden";
  const map =
    onMap() &&
    ![
      ...document.querySelectorAll(
        "input[type=password]:not(#sidebar #optionsTabContent #changePass input),#loginForm input[type=password],#battleForm,#attackSelection,#battleScene,#ajax [name=attack]",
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
  if (map) areaControls.sync();
}
ipc.on("inspect", () => {
  ready = false;
  inspect();
});
let active = false,
  nativeMap = true,
  waitForRelease = false,
  previous = null,
  held = new Set(),
  raf = 0;
function release() {
  for (const key of held) send("up", key);
  held.clear();
  previous = null;
}
ipc.on("pause", () => {
  areaControls.pause();
  active = false;
  release();
  cancelAnimationFrame(raf);
});
ipc.on("activate", (_, mode, card) => {
  nativeMap = mode === "native";
  waitForRelease = !!card;
  release();
  active = true;
  areaControls.sync();
  areaControls.open(card);
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
});
window.addEventListener("blur", release);
window.addEventListener("focus", areaControls.sync);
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
  if (!onMap()) return;
  if (fire[11]) areaControls.toggle();
  if (fire[4] || fire[5]) areaControls.scroll(fire[4] ? -1 : 1);
  const panelKey = [12, 13, 14, 15, 1, 0].find((i) => fire[i]);
  const handled =
    panelKey !== undefined &&
    areaControls.input(
      {
        12: "ArrowUp",
        13: "ArrowDown",
        14: "ArrowLeft",
        15: "ArrowRight",
        1: "Back",
        0: "Enter",
      }[panelKey],
    );
  if (nativeMap) return;
  const [x, y] = pad.axes;
  const dirs = [
    y < -0.52 || buttons[12],
    y > 0.52 || buttons[13],
    x < -0.52 || buttons[14],
    x > 0.52 || buttons[15],
    buttons[0],
  ];
  if (handled || areaControls.panelActive()) {
    waitForRelease = true;
    for (const key of held) send("up", key);
    held.clear();
    return;
  }
  if (waitForRelease) {
    if (dirs.some(Boolean)) return;
    waitForRelease = false;
  }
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
