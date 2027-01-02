// Synthetic battle controls only. Intercept the isolated game's entire HTTPS session.
const { app, session, BaseWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vc-attack-")));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, message) {
  for (let i = 0; i < 120; i++) {
    if (await check()) return;
    await wait(55);
  }
  throw Error(message);
}

function fixture(mode) {
  return `<!doctype html><meta charset="utf-8">
<div id="userLink">Test account</div>
<main id="content"><div id="battleBottomStats">Alpha Level: 31 HP: 124</div><div id="ajax">
<form id="battleForm">
<h3>Select an Attack</h3>
<div id="battleTopStats">Opponent Level: 18 HP: 72<img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3C/svg%3E"></div>
<div id="attackSelection">
<label><input name="attack" type="radio" hidden checked>Tackle</label>
<label><input name="attack" type="radio" hidden disabled>Scratch</label>
<label><input name="attack" type="radio" hidden id="gust">Gust</label>
<div style="height:140vh"></div>
<button type="submit" id="strike">Attack!</button>
</div>
<div id="itemView">
<label><input name="item" type="radio" hidden checked>Potion</label>
<label><input name="item" type="radio" hidden id="heal">Full Heal</label>
<button type="submit" id="item">Use Item</button>
</div>
</form></div></main>
<script>
window.record = {events: [], submissions: []};
window.stay = ${mode === "unchanged"};
window.cancel = ${mode === "cancelled"};
const area = document.querySelector("#ajax");
const strike = document.querySelector("#strike");
strike.addEventListener("mousemove", () => {
  requestAnimationFrame(() => {
    window.hoverPainted = true;
    if (${mode === "moved"}) strike.style.marginLeft = "80px";
  });
});
strike.addEventListener("click", e => {
  const r = strike.getBoundingClientRect();
  window.contact = [(e.clientX-r.left)/r.width, (e.clientY-r.top)/r.height];
  if (window.cancel || !window.hoverPainted) e.preventDefault();
});
document.querySelector("#gust").onchange=()=>{
  const extra=document.createElement("button");
  extra.type="button";
  extra.textContent="View stats";
  strike.before(extra);
};
for (const type of ["keydown", "pointerdown", "pointerup", "click"]) {
  strike.addEventListener(type, e => {
    record.events.push(e.isTrusted ? e.key || type : "untrusted");
  });
}
document.addEventListener("submit", e => {
  e.preventDefault();
  record.submissions.push([e.submitter?.id, document.hasFocus(),
    document.activeElement === strike, !!document.querySelector("#gust:checked")]);
  if (!stay) setTimeout(() => {
    area.innerHTML = "<p>Turn complete</p><button>Continue</button>";
  }, 120);
});
</script>`;
}

app
  .whenReady()
  .then(async () => {
    const ses = session.fromPartition("persist:vortex");
    ses.protocol.handle("https", (request) => {
      const url = new URL(request.url);
      const html =
        url.pathname === "/wildbattle/"
          ? fixture(url.searchParams.get("case"))
          : '<div id="userLink">Test account</div><main id="content"><h2>Dashboard</h2></main>';
      return new Response(html, {
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      });
    });
    await until(() => BaseWindow.getAllWindows().length, "window missing");
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const web = game.webContents,
      shell = panel.webContents;
    const js = (code) => shell.executeJavaScript(code);
    const site = (code) => web.executeJavaScript(code);
    const key = async (keyCode) => {
      shell.sendInputEvent({ type: "keyDown", keyCode });
      shell.sendInputEvent({ type: "keyUp", keyCode });
      await wait(115);
    };
    const active = (selector) =>
      js(`!!document.querySelector('${selector}[data-active=true]')`);
    async function focus(selector) {
      for (let i = 0; i < 8; i++) {
        if (await active(selector)) return;
        await key("Tab");
      }
      throw Error("Cannot focus " + selector);
    }
    await until(() => js('!!document.querySelector(".hero")'), "menu missing");
    win.focus();
    shell.focus();
    await js(`window.couch.listen(s => {
    window.state = s;
    if (s.surface?.submitting) window.pendingSeen = true;
  }); window.couch.send("open","Sign in"); true`);
    await until(
      () => js('window.state?.signedIn && state.surface?.kind==="page"'),
      "fixture missing",
    );
    const empty = { events: [], submissions: [] };
    const submission = ["strike", true, true, true];
    for (const mode of [
      "fullscreen",
      "unchanged",
      "cancelled",
      "controller",
      "item",
      "moved",
      "blocked",
    ]) {
      if (mode === "unchanged") win.setFullScreen(false);
      await until(
        () => win.isFullScreen() === (mode === "fullscreen"),
        "wrong window mode",
      );
      const previous = await js("state.surface.rev");
      await web.loadURL(
        "https://www.pokemon-vortex.com/wildbattle/?case=" + mode,
      );
      await until(
        () =>
          js(`state.surface?.kind==="attack" &&
      state.surface.rev !== ${JSON.stringify(previous)} && !!document.querySelector(".battle-option")`),
        "attack screen missing",
      );
      await until(() => shell.isFocused(), "shell not focused");
      assert.equal(
        await js(
          'state.surface.actions.find(a => a.label === "Scratch")?.disabled',
        ),
        true,
      );
      const painted = () =>
        js('!!document.querySelector("#root[data-inline]")');
      await until(painted, "missing original artwork");
      await js(`window.clears=0;
        new MutationObserver(ms=>{for(const m of ms)if(m.oldValue!==null)clears++})
          .observe(document.querySelector("#root"),{attributeOldValue:true,attributeFilter:["data-inline"]});
        true`);
      await site(`window.hiddenSprites=0;
        document.querySelector("#battleTopStats img").addEventListener("beforetoggle",e=>{if(e.newState==="closed")hiddenSprites++});true`);
      if (mode === "item") {
        const heal = await js(
          'state.surface.actions.find(a=>a.label==="Full Heal").id',
        );
        await focus(`[data-action="${heal}"]`);
        await key("Enter");
        await until(
          () => site("document.querySelector('#heal').checked"),
          "item selection missing",
        );
        await until(
          () => active('[data-group="Items"] .battle-command'),
          "item command not focused",
        );
        assert.deepEqual(
          await site("record"),
          empty,
          "selecting an item must not submit",
        );
        await js(
          `window.cross=false;navigator.getGamepads=()=>[{mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:18},(_,i)=>({pressed:i===0&&cross}))}];true`,
        );
        await until(
          () => js('!!document.querySelector(".battle-contact")'),
          "controller not ready",
        );
        await js("cross=true");
        await until(
          () => js('state.surface?.kind==="turn"'),
          "item confirmation failed",
        );
        await js("cross=false;navigator.getGamepads=()=>[];true");
        assert.deepEqual(await site("record"), {
          events: [],
          submissions: [["item", true, false, false]],
        });
        console.log("PASS controller Use Item, single confirmation");
        continue;
      }
      const move = await js(
        'state.surface.actions.find(a => a.label === "Gust").id',
      );
      await focus(`[data-action="${move}"]`);
      await key("Enter");
      await until(
        () => site('document.querySelector("#gust").checked'),
        "move not selected",
      );
      await until(
        () =>
          js(
            'document.querySelector(".battle-command[data-active=true] .battle-label")?.innerText === "Attack!" && !document.querySelector(".battle-command .battle-detail")',
          ),
        "Attack! not focused",
      );
      assert.deepEqual(
        await site("record"),
        empty,
        "selection must not submit",
      );
      const rev = await js("window.pendingSeen=false; state.surface.rev");
      assert.equal(
        await js("clears"),
        0,
        "move selection removed the image mask",
      );
      assert.equal(
        await site("hiddenSprites"),
        0,
        "move selection closed a sprite",
      );
      if (mode === "blocked" || mode === "moved") {
        if (mode === "blocked")
          await site(`const cover = document.createElement("div");
        cover.style.cssText="position:fixed;inset:0;z-index:5000"; document.body.append(cover); true`);
        await key("Enter");
        await until(
          () => js("pendingSeen && state.surface?.submitting===false"),
          "block not resolved",
        );
        assert.deepEqual(await site("record"), empty);
        await until(painted, "artwork not restored after block");
        console.log("PASS Attack! safely stopped", mode);
        if (mode === "moved") continue;
        // Windows may constrain the outer window to the desktop work area.
        // Verify the actual renderer viewport independently of that limit.
        for (const width of [1920, 3840]) {
          const height = (width * 9) / 16;
          panel.setBounds({ x: 0, y: 0, width, height });
          await until(
            () => js(`innerWidth === ${width} && innerHeight === ${height}`),
            "wrong battle viewport",
          );
          await until(
            () =>
              js(`(() => {
            const text = document.querySelector(".battle-option[aria-pressed=true] .battle-label");
            const r = text?.getBoundingClientRect();
            return text?.innerText === "Gust" && r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
          })()`),
            "selected move not visible",
          );
          console.log("PASS selected move visible", width, height);
        }
        continue;
      }
      const sentAt = Date.now();
      if (mode === "controller") {
        await js(
          `window.cross=false;navigator.getGamepads=()=>[{mapping:"standard",axes:[0,0,0.5,-0.5],buttons:Array.from({length:18},(_,i)=>({pressed:i===0&&cross}))}];true`,
        );
        await until(
          () =>
            js(
              'document.querySelector(".battle-contact span span")?.style.left==="70%"',
            ),
          "stick marker missing",
        );
        assert.deepEqual(
          await site("record"),
          empty,
          "moving the stick must not confirm",
        );
        await js("cross=true");
      } else await key("Enter");
      await until(
        () => site("record.events.includes('click')"),
        "Attack! not activated",
      );
      const expected = {
        ...empty,
        events: ["pointerdown", "pointerup", "click"],
        submissions: mode === "cancelled" ? [] : [submission],
      };
      assert.deepEqual(
        await site("record"),
        expected,
        "single native activation after hover and layout restoration",
      );
      if (mode === "controller") {
        const [x, y] = await site("contact");
        assert.ok(
          Math.abs(x - 0.7) < 0.06 && Math.abs(y - 0.3) < 0.06,
          "stick position not mapped to button",
        );
        await js("cross=false;navigator.getGamepads=()=>[];true");
      }
      if (mode === "unchanged" || mode === "cancelled") {
        await until(() => shell.isFocused(), "panel did not regain focus");
        assert.equal(await js("state.surface.submitting"), true);
        await key("Enter");
        await until(
          () => js("state.surface?.submitting===false"),
          "no response timeout",
        );
        assert.ok(
          Date.now() - sentAt >= 3200,
          "command unlocked before the response timeout",
        );
        await wait(200);
        assert.equal(await js("state.surface.rev"), rev);
        assert.deepEqual(
          await site("record"),
          expected,
          "no implicit retry or queued input",
        );
        assert.equal(
          await js("clears"),
          0,
          "press or timeout removed the image mask",
        );
        assert.equal(
          await site("hiddenSprites"),
          0,
          "press or timeout closed a sprite",
        );
        assert.equal(
          await js(
            'document.querySelector("[data-active=true] .battle-label")?.innerText',
          ),
          "Attack!",
        );
        assert.ok(panel.getVisible() && shell.isFocused());
        if (mode === "cancelled")
          assert.match(await js("state.surface.feedback"), /cancelled/);
        console.log(
          "PASS",
          mode,
          "kept controls and artwork in place without retry",
        );
        continue;
      }
      await until(
        () => js('state.surface?.kind==="turn"'),
        "turn report missing",
      ).catch(async (error) => {
        console.error(
          mode,
          await site("record"),
          await js(
            '[document.hasFocus(), state.surface?.kind, state.surface?.feedback, document.querySelector("[data-active=true]")?.innerText]',
          ),
        );
        throw error;
      });
      await wait(250);
      assert.deepEqual(await site("record"), expected);
      console.log("PASS Attack!", mode);
    }
    app.exit(0);
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });

const root =
  process.env.VC_TEST_PACKAGE === "1"
    ? "../release/VortexCouch/resources/app.asar/desktop/"
    : "../desktop/";
require(root + "main.cjs");
