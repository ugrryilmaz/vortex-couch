// Display an existing, already painted <img> on the same page. The DOM node
// never leaves its document. No URLs, pixel data or cache entries cross IPC.
const { ipcRenderer: ipc } = require("electron");
let rev = "",
  elements = new Map(),
  veil,
  style;
const shown = new Map();
const mirrors = new Map();
function reset() {
  for (const [el, vars] of shown) {
    if (el.matches(":popover-open")) el.hidePopover();
    el.removeAttribute("popover");
    el.removeAttribute("data-vc-inline");
    for (const name of vars) el.style.removeProperty(name);
  }
  shown.clear();
  mirrors.clear();
  if (veil) veil.remove();
  veil = null;
}
globalThis.vcInlineMedia = (id, images) => {
  if (id !== rev) reset();
  rev = id;
  elements = images;
};
ipc.on("hide-inline", reset);
window.addEventListener("pagehide", reset);
function setup() {
  if (!style) {
    style = new CSSStyleSheet();
    style.replaceSync(`
   [data-vc-inline]:popover-open {
    position:fixed!important;margin:0!important;inset:auto!important;
    overflow:clip!important;pointer-events:none!important;border:0!important;
    box-shadow:none!important;padding:0!important;transform:none!important;
    animation:none!important;transition:none!important;box-sizing:border-box!important;
    max-height:none!important;max-width:none!important;
   }
   [data-vc-inline]:popover-open::backdrop {background:transparent!important;pointer-events:none!important}
   div[data-vc-inline]:popover-open {inset:0!important;width:100vw!important;height:100vh!important;background:#292a2c!important}
   div[data-vc-inline]:popover-open > canvas {
    all:initial!important;display:block!important;position:absolute!important;pointer-events:none!important;
   }
   img[data-vc-inline]:popover-open, div[data-vc-inline]:popover-open > canvas {
    left:var(--vc-left)!important;top:var(--vc-top)!important;
    width:var(--vc-dim)!important;height:var(--vc-dim)!important;
    object-fit:contain!important;background:transparent!important;
   }
  `);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
  }
  if (!veil) {
    veil = document.createElement("div");
    veil.setAttribute("aria-hidden", "true");
    veil.setAttribute("data-vc-inline", "");
    veil.popover = "manual";
    document.documentElement.append(veil);
    veil.showPopover();
  }
  return veil.matches(":popover-open") && veil.offsetWidth >= innerWidth - 2;
}

// An image can occupy only one popover. Paint additional visible placements
// inside the same document without cloning the source or reading pixels.
function paintMirror(img, canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  if (!img.naturalWidth || !img.naturalHeight) return false;
  const scale = size / Math.max(img.naturalWidth, img.naturalHeight);
  const w = img.naturalWidth * scale,
    h = img.naturalHeight * scale;
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return true;
}
document.addEventListener(
  "load",
  (event) => {
    for (const [key, canvas] of mirrors)
      if (elements.get(key) === event.target) paintMirror(event.target, canvas);
  },
  true,
);

ipc.on("inline", (_, { id, seq, slots }) => {
  if (id !== rev || !elements) return;
  const visible = [];
  try {
    if (!slots.length) {
      reset();
      return;
    }
    if (!setup()) return;
    const placed = new Set(),
      mirrored = new Set();
    for (const { key, x, y, d } of slots) {
      const el = elements.get(key);
      if (
        !(el instanceof HTMLImageElement) ||
        !el.isConnected ||
        !el.complete ||
        el.naturalWidth < 1
      )
        continue;
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(d) ||
        d <= 0 ||
        d > innerWidth / 4
      )
        continue;
      let target = el;
      if (placed.has(el)) {
        if (mirrored.has(key)) continue;
        const size = Math.min(512, Math.ceil(d * devicePixelRatio));
        let canvas = mirrors.get(key);
        if (!canvas || canvas.width !== size) {
          canvas?.remove();
          canvas = document.createElement("canvas");
          canvas.width = canvas.height = size;
          if (!paintMirror(el, canvas)) continue;
          mirrors.set(key, canvas);
          veil.append(canvas);
        }
        mirrored.add(key);
        target = canvas;
      } else if (!shown.has(el)) {
        if (el.hasAttribute("popover")) continue;
        el.popover = "manual";
        el.setAttribute("data-vc-inline", "");
        shown.set(el, ["--vc-left", "--vc-top", "--vc-dim"]);
      }
      for (const [name, n] of [
        ["--vc-left", x],
        ["--vc-top", y],
        ["--vc-dim", d],
      ]) {
        if (target.style.getPropertyValue(name) !== n + "px")
          target.style.setProperty(name, n + "px");
      }
      if (!el.matches(":popover-open")) el.showPopover();
      const box = target.getBoundingClientRect();
      if (
        Math.abs(box.x - x) < 2 &&
        Math.abs(box.y - y) < 2 &&
        Math.abs(box.width - d) < 2 &&
        Math.abs(box.height - d) < 2
      ) {
        placed.add(el);
        visible.push(key);
      }
    }
    for (const [key, canvas] of mirrors) {
      if (mirrored.has(key)) continue;
      canvas.remove();
      mirrors.delete(key);
    }
    for (const [el, vars] of shown) {
      if (placed.has(el)) continue;
      if (el.matches(":popover-open")) el.hidePopover();
      el.removeAttribute("popover");
      el.removeAttribute("data-vc-inline");
      for (const name of vars) el.style.removeProperty(name);
      shown.delete(el);
    }
  } catch {
    visible.length = 0;
    reset();
  } finally {
    if (!visible.length) reset();
    ipc.send("inline-ready", { id, seq, visible });
  }
});
