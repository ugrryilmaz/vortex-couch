const fs = require("node:fs"),
  path = require("node:path");
const { app, ipcMain } = require("electron");
const { allowed } = require("../desktop/policy.cjs");
const label = (value, list) => (list.includes(value) ? value : "other");
const count = (n) => (Number.isInteger(n) && n >= 0 && n <= 20000 ? n : null);
function createSession({ web, ses, root, read, trusted }) {
  const dir = path.join(root, "diagnostics");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "local-" + Date.now() + ".jsonl");
  fs.writeFileSync(file, "", { flag: "wx", mode: 0o600 });
  const start = Date.now();
  let lines = 0,
    prevScope = null,
    lastRev = null,
    requestUntil = 0;
  const log = (event, fields = {}) => {
    if (lines++ >= 4000) return;
    const { site } = read();
    try {
      fs.appendFileSync(
        file,
        JSON.stringify({
          ms: Date.now() - start,
          source: site ? "site" : "couch",
          event,
          ...fields,
        }) + "\n",
      );
    } catch {
      lines = 4000;
      console.warn("Local diagnostic file unavailable.");
    }
  };
  console.log(
    "Local diagnostic session. Use F8 on the team or shop screen to compare the website.",
  );
  log("started");
  ipcMain.on("local-map-frames", (event, data) => {
    if (!trusted(event) || !read().map || !data) return;
    const gpu = app.getGPUFeatureStatus();
    log("map-frames", {
      source: "site",
      fps: count(data.fps),
      p95: count(data.p95),
      over25: count(data.over25),
      frames: count(data.frames),
      compositing: gpu.gpu_compositing === "enabled",
      canvas: (gpu["2d_canvas"] ?? gpu.canvas) === "enabled",
    });
  });
  const action = (a) => {
    if (!a) return "missing";
    if (/^continue\b/i.test(a.label)) return "continue";
    if (/^attack\b/i.test(a.label)) return "attack";
    if (/\b(buy|purchase|checkout|order)\b/i.test(a.label)) return "buy";
    if (/pok.\s*ball/i.test(a.label)) return "ball";
    return label(a.type, ["button", "choice", "check", "select", "text"]);
  };
  const active = () => !!read().scope;
  let requestSource = "couch";
  const inflight = new Map();
  const mark = () => {
    requestSource = read().site ? "site" : "couch";
    requestUntil = Date.now() + 8000;
  };
  function state() {
    const { scope, surface, site } = read();
    if (!scope) {
      if (prevScope && !web.isDestroyed()) web.send("local-scope", false);
      prevScope = null;
      lastRev = null;
      return;
    }
    const mode = scope + ":" + site;
    if (prevScope !== mode || lastRev !== surface.rev) {
      web.send("local-scope", true);
      log("screen", {
        screen: scope,
        controls: surface.actions.length,
        quantityCandidates: surface.actions.filter((a) =>
          ["select", "text"].includes(a.type),
        ).length,
        selected: surface.actions.filter((a) => a.selected).length,
        busy: !!surface.busy,
        alert: !!surface.alert,
      });
    }
    prevScope = mode;
    lastRev = surface.rev;
  }
  ipcMain.on("local-health", (e, m) => {
    if (!active() || !trusted(e) || !m) return;
    if (m.event === "layout") {
      return log("layout", {
        forms: count(m.forms),
        checked: count(m.checked),
        submit: count(m.submit),
        numeric: count(m.numeric),
        dialog: !!m.dialog,
        viewport: !!m.viewport,
        focus: !!m.focus,
      });
    }
    if (
      ![
        "click",
        "pointerdown",
        "change",
        "invalid",
        "submit",
        "click-prevented",
        "submit-prevented",
        "script-error",
        "unhandled-promise",
      ].includes(m.event)
    )
      return;
    if (m.event === "click" || m.event === "submit") mark();
    log(m.event, {
      control: label(m.control, [
        "radio",
        "check",
        "number",
        "submit",
        "button",
        "select",
        "link",
        "form",
        "field",
      ]),
      form: !!m.form,
      viewport: !!m.viewport,
      focus: !!m.focus,
    });
  });
  ipcMain.on("battle-input", (e, m) => {
    if (active() && trusted(e))
      log("battle", {
        stage: label(m?.type, [
          "point",
          "hover",
          "blocked",
          "stale",
          "click",
          "submit",
          "settled",
          "invalid",
        ]),
      });
  });
  // Only status and method of recently initiated requests, no path or body.
  ses.webRequest.onSendHeaders((d) => {
    if (
      Date.now() > requestUntil ||
      !read().signedIn ||
      d.webContentsId !== web.id ||
      !allowed(d.url) ||
      !["xhr", "mainFrame", "fetch"].includes(d.resourceType)
    )
      return;
    if (inflight.size < 100) inflight.set(d.id, requestSource);
  });
  const observe = (d, failed) => {
    const source = inflight.get(d.id);
    inflight.delete(d.id);
    if (!source || !read().signedIn || !allowed(d.url)) return;
    log("response", {
      source,
      kind: d.resourceType,
      method: label(d.method, ["GET", "POST", "PUT", "PATCH", "DELETE"]),
      status: count(d.statusCode),
      failed,
    });
  };
  ses.webRequest.onCompleted((d) => observe(d, false));
  ses.webRequest.onErrorOccurred((d) => observe(d, true));
  return {
    state,
    ended() {
      requestUntil = 0;
      inflight.clear();
      prevScope = null;
      lastRev = null;
    },
    selected(a, stale) {
      if (active()) {
        mark();
        log("intent", {
          action: action(a),
          stale: !!stale,
          disabled: !!a?.disabled,
        });
      }
    },
    forwarded(via) {
      if (active()) log("dispatch", { via });
    },
    denied() {
      if (active()) log("popup-blocked");
    },
    changed() {
      if (active()) log("compare");
    },
  };
}
module.exports = { createSession };
