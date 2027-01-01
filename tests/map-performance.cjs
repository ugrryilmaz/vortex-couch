// Offline-only frame pacing probe. Measures callbacks, not display latency.
const { app, BaseWindow, session } = require("electron");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { setTimeout: wait } = require("node:timers/promises");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vc-map-")));
const map = `<!doctype html><style>
  body{margin:0;overflow:hidden;background:#242527}
  canvas{width:100vw;height:100vh}
  #userLink{position:absolute;color:white;font:18px sans-serif;padding:1em}
</style><div id="userLink">Offline map test</div><canvas width="960" height="540"></canvas>`;

// Scroll a procedural tile pattern. Nothing here reads the game's canvas.
async function measure(width) {
  const canvas = document.querySelector("canvas");
  canvas.width = width;
  canvas.height = (width * 9) / 16;
  const ctx = canvas.getContext("2d", { alpha: false });
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const pattern = tile.getContext("2d");
  for (let i = 0; i < 64; i++) {
    pattern.fillStyle = ["#344740", "#35504c", "#455950", "#3e5147"][
      (i * 31) % 4
    ];
    pattern.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
  }
  const frames = [],
    keys = [];
  let input;
  const onKey = (e) => {
    if (e.key === "ArrowLeft") input = e.timeStamp;
  };
  addEventListener("keydown", onKey);
  const start = performance.now();
  let last;
  while (performance.now() - start < 3500) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    if (now - start > 500 && last) frames.push(now - last);
    if (input != null) {
      keys.push(now - input);
      input = undefined;
    }
    last = now;
    const offset = Math.floor((now - start) / 6) % 256;
    for (let x = -offset; x < width; x += 256)
      for (let y = 0; y < canvas.height; y += 256) ctx.drawImage(tile, x, y);
  }
  removeEventListener("keydown", onKey);
  return { frames, keys };
}

function stats({ frames, keys }) {
  const percentile = (samples, p) =>
    Math.round(
      samples.sort((a, b) => a - b)[Math.floor(samples.length * p)] * 10,
    ) / 10;
  assert(frames.length && keys.length, "missing synthetic map frames or keys");
  return {
    fps: Math.round((1000 * frames.length) / frames.reduce((a, b) => a + b)),
    frameP95ms: percentile(frames, 0.95),
    over25ms: frames.filter((ms) => ms > 25).length,
    frames: frames.length,
    keyToCallbackP95ms: percentile(keys, 0.95),
  };
}

app
  .whenReady()
  .then(async () => {
    const ses = session.fromPartition("persist:vortex");
    ses.protocol.handle(
      "https",
      (request) =>
        new Response(
          new URL(request.url).pathname === "/map/live"
            ? map
            : '<div id="userLink">Offline</div><h2>Dashboard</h2>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        ),
    );
    async function until(check) {
      for (let i = 0; i < 100; i++) {
        if (await check()) return;
        await wait(60);
      }
      throw Error("Map probe timeout: " + check);
    }
    await until(
      () => BaseWindow.getAllWindows()[0]?.contentView.children.length === 2,
    );
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const web = game.webContents;
    await until(() =>
      panel.webContents.executeJavaScript('!!document.querySelector(".hero")'),
    );
    win.focus();
    await panel.webContents.executeJavaScript(
      'window.couch.send("open","Explore");true',
    );
    await until(
      () => game.getVisible() && !panel.getVisible() && web.isFocused(),
    );
    assert(
      await web.executeJavaScript(
        'document.getElementById("userLink")?.textContent === "Offline map test"',
      ),
    );
    for (const width of [960, 3840]) {
      const timer = setInterval(() => {
        web.sendInputEvent({ type: "keyDown", keyCode: "Left" });
        web.sendInputEvent({ type: "keyUp", keyCode: "Left" });
      }, 131);
      try {
        const samples = await web.executeJavaScript(`(${measure})(${width})`);
        console.log(width, stats(samples));
      } finally {
        clearInterval(timer);
      }
    }
    const gpu = app.getGPUFeatureStatus();
    console.log({
      gpu_compositing: gpu.gpu_compositing,
      canvas: gpu["2d_canvas"] ?? gpu.canvas,
      webgl: gpu.webgl,
      viewport: await web.executeJavaScript(
        "[innerWidth,innerHeight,devicePixelRatio]",
      ),
    });
    app.exit(0);
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });
setTimeout(() => app.exit(1), 30000);
require("../desktop/main.cjs");
