// Never load a live site in this check. The profile, pages and logs are disposable.
const { app, BaseWindow, session } = require("electron");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const fixture = require("./fixtures.cjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vc-local-diagnostic-"));
app.setPath("userData", dir);
process.chdir(dir);
process.argv.push("--vc-local-test");
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, description) {
  for (let i = 0; i < 125; i++) {
    if (await check()) return;
    await pause(60);
  }
  throw Error(description);
}
const shopColors = ["#10e010", "#e010e0"];
const swatch = (fill) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="${fill}"/></svg>`;
  return `<img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">`;
};
const shop = `<!doctype html><meta charset="utf-8"><div id="userLink">PRIVATE_TEST_NAME</div>
<main id="content"><h2>Pokémart</h2>
<form onsubmit="event.preventDefault();window.submitted++">
<table id="items-content-balls">
<tr><th colspan="3">Item</th><th>Bag</th><th>Price</th><th>Purchase</th></tr>
<tr><td>${swatch(shopColors[0])}</td><td><span hidden>SECRET_VALUE</span>Poké Ball</td><td>${swatch("#e0e010")}?</td><td>5</td><td>$ 250</td>
<td><select><option>0</option><option>1</option></select></td></tr>
<tr hidden><td>Hidden item</td><td>3</td><td>$ 100</td><td><select><option>0</option></select></td></tr>
<tr><td colspan="3">${swatch(shopColors[1])}Ultra Ball</td><td>2</td><td>$ 1,500</td>
<td><select><option>0</option><option selected>1</option><option>2</option></select></td></tr>
</table>
<label>Poké Ball <input type="number" min="1" value="789432"></label>
<input type="hidden" value="SECRET_VALUE">
<button type="submit">Buy</button>
${"<p>Restocking <button type='button' disabled>Unavailable</button></p>".repeat(28)}
</form></main><script>window.submitted=0</script>`;

function pixelReader(image, viewport) {
  const [scaleFactor] = image.getScaleFactors();
  const { width, height } = image.getSize(scaleFactor);
  const bitmap = image.toBitmap({ scaleFactor });
  assert.equal(bitmap.length, width * height * 4, "unexpected capture size");
  return ([x, y]) => {
    const px = Math.floor((x * width) / viewport.width);
    const py = Math.floor((y * height) / viewport.height);
    const offset = 4 * (py * width + px);
    return bitmap.subarray(offset, offset + 4);
  };
}

async function checkShopIcons(shell, web, viewport, scrolledPane) {
  const swatches = shopColors.map((color) =>
    Buffer.from(color.slice(1), "hex"),
  );
  await until(
    async () => {
      const [front, back] = (
        await Promise.all([shell.capturePage(), web.capturePage()])
      ).map((image) => pixelReader(image, viewport));
      return Object.entries(viewport.centers).every(([pane, centers]) =>
        centers.every((center, i) => {
          const painted = back(center);
          // Equal red and blue channels work with both RGBA and BGRA bitmaps.
          const hasSwatch =
            painted[3] === 255 &&
            swatches[i].every(
              (expected, channel) => Math.abs(painted[channel] - expected) < 12,
            );
          return pane === scrolledPane
            ? front(center)[3] === 255 && !hasSwatch
            : front(center)[3] === 0 && hasSwatch;
        }),
      );
    },
    scrolledPane
      ? `Pokémart icons did not update after scrolling ${scrolledPane}`
      : "Pokémart product icons did not paint in both panes",
  );
}

const read = () => {
  const dirPath = path.join(dir, "diagnostics");
  const log = fs.readFileSync(
    path.join(dirPath, fs.readdirSync(dirPath)[0]),
    "utf8",
  );
  assert.doesNotMatch(
    log,
    /PRIVATE_TEST_NAME|SECRET_VALUE|789432|https?:|vortex\.com|pokemart|Pidgey|Poké Ball|Ultra Ball|unsafe_marker/i,
  );
  return log
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
};
app
  .whenReady()
  .then(async () => {
    const ses = session.fromPartition("persist:vortex");
    const requests = [];
    ses.protocol.handle("https", (request) => {
      const url = new URL(request.url);
      requests.push(url.pathname);
      const html =
        url.pathname === "/pokemart/"
          ? shop
          : url.pathname === "/wildbattle/"
            ? fixture(request.url)
            : '<div id="userLink">PRIVATE_TEST_NAME</div><main id="content"><h2>Dashboard</h2></main>';
      return new Response(html, {
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      });
    });
    await until(() => BaseWindow.getAllWindows().length, "no window");
    const win = BaseWindow.getAllWindows()[0],
      [game, panel] = win.contentView.children;
    const shell = panel.webContents,
      web = game.webContents;
    const js = (code) => shell.executeJavaScript(code);
    const press = async (wc, keyCode) => {
      wc.sendInputEvent({ type: "keyDown", keyCode });
      wc.sendInputEvent({ type: "keyUp", keyCode });
      await pause(140);
    };
    await until(() => js('!!document.querySelector(".hero")'), "no menu");
    win.focus();
    shell.focus();
    await js(
      'window.couch.listen(v=>window.lastState=v);window.couch.send("open","Sign in");true',
    );
    await until(
      () =>
        js('window.lastState?.signedIn && lastState.surface?.kind==="page"'),
      "no home",
    );
    await press(shell, "F8");
    assert(panel.getVisible());
    assert.equal(read().length, 1);
    for (const [route, screen, label] of [
      ["pokemart", "shop", "Buy"],
      ["wildbattle", "team", "Continue"],
    ]) {
      const requestStart = requests.length;
      await web.loadURL(
        "https://www.pokemon-vortex.com/" + route + "/?unsafe_marker",
      );
      await until(
        () => read().some((e) => e.event === "screen" && e.screen === screen),
        "no trace for " + screen,
      );
      await until(
        () =>
          js(
            '!!window.lastState?.surface?.actions.some(a=>a.label==="' +
              label +
              '")',
          ),
        "missing " + label,
      );
      await until(() => shell.isFocused(), "no panel focus");
      let shopViewport;
      if (screen === "shop") {
        await until(
          () => js('document.getElementById("root").dataset.inline === "4"'),
          "missing Pokémart icon slots in the product list and selectors",
        );
        shopViewport = await js(`(() => {
          const center = (row) => {
            const box = row?.querySelector(".art-disc")?.getBoundingClientRect();
            return box ? [box.x + box.width / 2, box.y + box.height / 2] : null;
          };
          const products = ["Poké Ball", "Ultra Ball"];
          const rows = [...document.querySelectorAll(".reader-notes p")];
          return {
            width: innerWidth,
            height: innerHeight,
            centers: {
              notes: products.map(name => center(rows.find(row => row.textContent.startsWith(name)))),
              actions: products.map(name => {
                const action = lastState.surface.actions.find(a => a.type === "select" && a.label === name);
                return center(document.querySelector('[data-action="' + action.id + '"]'));
              }),
            },
          };
        })()`);
        assert.ok(
          Object.values(shopViewport.centers).flat().every(Boolean),
          "missing Pokémart product artwork",
        );
        assert.deepEqual(
          await js(
            `[...document.querySelectorAll(".reader-notes p:has(.art-item)")].map(p=>p.textContent)`,
          ),
          ["Poké Ball · In bag 5 · $250", "Ultra Ball · In bag 2 · $1,500"],
        );
        await checkShopIcons(shell, web, shopViewport);
        for (const pane of ["notes", "actions"]) {
          const scroll = (down) =>
            js(`(() => {
            const part = document.querySelector(".reader-${pane}");
            part.scrollTop = ${down ? "part.scrollHeight" : "0"};
            return part.scrollTop;
          })()`);
          assert.ok(await scroll(true), `Pokémart ${pane} should scroll`);
          await checkShopIcons(shell, web, shopViewport, pane);
          assert.equal(await scroll(false), 0);
          await checkShopIcons(shell, web, shopViewport);
        }
      }
      await press(shell, "F8");
      await until(
        () => !panel.getVisible() && game.getVisible() && web.isFocused(),
        "no native view",
      );
      assert.equal(
        await web.executeJavaScript(
          'document.querySelectorAll("[data-vc-inline]").length',
        ),
        0,
      );
      if (screen === "shop") {
        assert.equal(
          await web.executeJavaScript('!!document.querySelector("canvas")'),
          false,
        );
        assert.equal(await web.executeJavaScript("submitted"), 0);
      }
      await press(web, "F8");
      await until(() => panel.getVisible() && shell.isFocused(), "no panel");
      await until(
        () => js("!!document.querySelector('[data-action]')"),
        "no actions",
      );
      if (screen === "shop") {
        await checkShopIcons(shell, web, shopViewport);
        assert.equal(
          await js('JSON.stringify(lastState).includes("data:image/")'),
          false,
        );
        console.log(
          "PASS Pokémart product icons in both panes, with independent scroll and F8 return",
        );
        const quantities = await js(
          'lastState.surface.actions.filter(a=>a.type==="select").map(a=>[a.label,a.unitPrice,a.detail])',
        );
        assert.deepEqual(quantities, [
          ["Poké Ball", "$250", "0"],
          ["Ultra Ball", "$1,500", "1"],
        ]);
        await js(`[...document.querySelectorAll("[data-action]")]
          .find(el=>el.textContent.includes("Ultra Ball") && el.textContent.includes("$1,500 each · Qty 1")).click()`);
        await until(
          () =>
            js(
              'document.querySelector(".vc-editor h2")?.textContent==="Ultra Ball" && document.querySelector(".vc-option.hot")?.textContent==="1"',
            ),
          "wrong item or initial quantity",
        );
        await press(shell, "Down");
        await press(shell, "Enter");
        await until(
          () =>
            js(
              'lastState.surface.actions.some(a=>a.label==="Ultra Ball" && a.detail==="2")',
            ),
          "quantity did not update",
        );
        assert.deepEqual(
          await web.executeJavaScript(
            '[...document.querySelectorAll("select")].map(el=>el.selectedIndex)',
          ),
          [0, 0, 2],
        );
        assert.equal(await web.executeJavaScript("submitted"), 0);
        console.log(
          "PASS item labels, price and independent quantity selection",
        );
      }
      await js(
        'window.couch.send("perform",{id:lastState.surface.actions.find(a=>a.label==="' +
          label +
          '").id,rev:lastState.surface.rev});true',
      );
      if (screen === "shop") {
        await until(
          () => web.executeJavaScript("submitted===1"),
          "no mock submit",
        );
        await until(
          () => read().some((e) => e.event === "submit-prevented"),
          "no submit event",
        );
        assert.deepEqual(
          requests
            .slice(requestStart)
            .filter((urlPath) => urlPath !== "/favicon.ico"),
          ["/pokemart/"],
          "Pokémart images must avoid additional site requests",
        );
      } else {
        await until(
          () => js('lastState.surface?.kind==="attack"'),
          "no transition",
        );
      }
      console.log("PASS", screen, "comparison, return and dispatch");
    }
    const rows = read();
    assert.equal(rows.filter((e) => e.event === "compare").length, 4);
    assert.equal(rows.filter((e) => e.event === "click").length, 2);
    assert.deepEqual(
      rows.filter((e) => e.event === "intent").map((e) => e.action),
      ["select", "buy", "continue"],
    );
    assert.deepEqual(
      rows.filter((e) => e.event === "dispatch").map((e) => e.via),
      ["dom", "dom", "pointer"],
    );
    assert(rows.some((e) => e.event === "battle"));
    assert(rows.some((e) => e.event === "submit-prevented"));
    console.log("PASS sanitized trace, no automatic resubmission");
    await pause(470);
    win.close();
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
require("../desktop/main.cjs");
