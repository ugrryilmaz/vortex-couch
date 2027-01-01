// Included only by the local diagnosis task. No event text, fields, addresses,
// request data or CSS selectors leave this renderer.
const { ipcRenderer: ipc } = require("electron");
// Passive, aggregate callback timing on the native map only. No input,
// canvas contents or game state are collected.
let frameRequest;
ipc.on("pause", () => cancelAnimationFrame(frameRequest));
ipc.on("activate", () => {
  cancelAnimationFrame(frameRequest);
  if (!/^\/map\/live\/?$/.test(location.pathname)) return;
  let last,
    elapsed = 0;
  const samples = [];
  function frame() {
    const now = performance.now();
    if (last && document.hasFocus() && now - last < 1000) {
      samples.push(now - last);
      elapsed += now - last;
    }
    last = now;
    if (elapsed >= 4000) {
      samples.sort((a, b) => a - b);
      ipc.send("local-map-frames", {
        fps: Math.round((samples.length * 1000) / elapsed),
        p95: Math.round(samples[Math.floor(samples.length * 0.95)]),
        over25: samples.filter((ms) => ms > 25).length,
        frames: samples.length,
      });
      samples.length = elapsed = 0;
    }
    frameRequest = requestAnimationFrame(frame);
  }
  frameRequest = requestAnimationFrame(frame);
});
let active = false;
const allowed = () =>
  active &&
  !document.querySelector('input[type="password"]') &&
  !document.documentElement.matches(".vc-auth");
const selector =
  "input,button,select,textarea,a[href],label,[role=button],[onclick]";
function kind(el) {
  if (!el) return "other";
  if (el.matches("input[type=radio]")) return "radio";
  if (el.matches("input[type=checkbox]")) return "check";
  if (el.matches("input[type=number]")) return "number";
  if (
    el.matches("input[type=submit],button[type=submit]") ||
    el.type === "submit"
  )
    return "submit";
  if (el.matches("button,input[type=button],[role=button]")) return "button";
  if (el.matches("select")) return "select";
  if (el.matches("a[href]")) return "link";
  if (el.matches("form")) return "form";
  if (el.matches("input,textarea")) return "field";
  return "other";
}
function stats() {
  if (!allowed()) return;
  const base = document.querySelector("#content,main") || document.body;
  const visible = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const count = (sel) => [...base.querySelectorAll(sel)].filter(visible).length;
  ipc.send("local-health", {
    event: "layout",
    viewport: innerWidth > 0 && innerHeight > 0,
    focus: document.hasFocus(),
    forms: base.querySelectorAll("form").length,
    checked: base.querySelectorAll("input[type=radio]:checked").length,
    submit: count("button,input[type=submit],input[type=button]"),
    numeric: count("input[type=number]"),
    dialog: [
      ...document.querySelectorAll(
        "[role=dialog],dialog[open],[role=alert],.error,.alert-danger",
      ),
    ].some(visible),
  });
}
ipc.on("local-scope", (_, on) => {
  active = on;
  if (on) stats();
});
for (const name of ["pointerdown", "click", "change", "invalid", "submit"]) {
  window.addEventListener(
    name,
    (e) => {
      if (!allowed()) return;
      const el =
        e.target instanceof Element
          ? e.target.closest(selector + ",form")
          : null;
      const type = kind(el);
      const owner = el?.form || el?.closest("form");
      const details = {
        event: name,
        control: type,
        form: !!owner,
        focus: !!el && el === document.activeElement,
        viewport: innerHeight > 0 && innerWidth > 0,
      };
      ipc.send("local-health", details);
      if (name === "click" || name === "submit")
        setTimeout(() => {
          if (allowed() && e.defaultPrevented)
            ipc.send("local-health", {
              ...details,
              event: name + "-prevented",
            });
        }, 0);
      if (name === "click" || name === "invalid") setTimeout(stats, 450);
    },
    true,
  );
}
window.addEventListener("error", (e) => {
  if (allowed() && e instanceof ErrorEvent)
    ipc.send("local-health", { event: "script-error" });
});
window.addEventListener("unhandledrejection", () => {
  if (allowed()) ipc.send("local-health", { event: "unhandled-promise" });
});
