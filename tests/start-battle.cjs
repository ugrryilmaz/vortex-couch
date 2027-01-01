// Standalone Electron regression for the user-confirmed team -> action transition.
// No game requests, login details, assets or persistent personal profile.
const { app, session, BaseWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, message) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await wait(55);
  }
  throw Error(message);
}
app.setPath(
  "userData",
  fs.mkdtempSync(path.join(os.tmpdir(), "vc-start-battle-")),
);

const fixture = `<!doctype html><meta charset="utf-8">
<div id="userLink">Test account</div>
<main id="content"><div id="ajax">
<h3>Select a Pokémon to battle</h3>
<form id="battleForm">
<label class="card"><input type="radio" required checked name="party" value="first"><b>Alpha</b> Level: 31 HP: 124</label>
<label class="card"><input type="radio" required name="party" value="second"><b>Beta</b> Level: 7 HP: 28</label>
<h3>Wild Opponent</h3><div class="opponent_pokemon">Opponent Level: 18 HP: 72</div>
<div style="height:140vh"></div>
<input id="start" type="submit" value="Continue">
</form>
</div></main>
<script>
window.record={events:[], submissions:[]};
window.stay=false;
for(const type of ['pointerdown','pointerup','click']) document.addEventListener(type,e=>{
  if(e.target.id==='start')record.events.push(e.type);
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  record.submissions.push([document.activeElement.id,e.submitter?.id,e.target.elements.party.value]);
  if(stay || (record.events.join(',')!=='pointerdown,pointerup,click' && !window.allowKeyboard))return;
  setTimeout(()=>{
    document.querySelector('#ajax').innerHTML='<h3>Select an Attack</h3><button>Move</button>';
  },250);
});
</script>`;

app
  .whenReady()
  .then(async () => {
    const ses = session.fromPartition("persist:vortex");
    ses.protocol.handle("https", (request) => {
      const page =
        new URL(request.url).pathname === "/wildbattle/"
          ? fixture
          : '<div id="userLink">Test account</div><main id="content"><h2>Dashboard</h2></main>';
      return new Response(page, {
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      });
    });
    await until(() => BaseWindow.getAllWindows().length, "window missing");
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const shell = panel.webContents,
      web = game.webContents;
    const js = (code) => shell.executeJavaScript(code);
    const site = (code) => web.executeJavaScript(code);
    const key = async (keyCode) => {
      shell.sendInputEvent({ type: "keyDown", keyCode });
      shell.sendInputEvent({ type: "keyUp", keyCode });
      await wait(115);
    };
    await until(() => js('!!document.querySelector(".hero")'), "menu missing");
    win.focus();
    shell.focus();
    await js(
      'window.couch.listen(s=>window.state=s); window.couch.send("open","Sign in");true',
    );
    await until(
      () => js('window.state?.signedIn && state.surface?.kind==="page"'),
      "test account missing",
    );
    for (const mode of [
      "first",
      "second",
      "gamepad",
      "mouse",
      "blocked",
      "unchanged",
    ]) {
      await web.loadURL("https://www.pokemon-vortex.com/wildbattle/");
      await until(
        () =>
          js(
            'window.state?.surface?.kind==="team" && !!document.querySelector("[data-action]")',
          ),
        "team missing",
      );
      assert.equal(
        await site(
          'document.querySelector("#start").getBoundingClientRect().top>innerHeight',
        ),
        true,
      );
      await until(() => shell.isFocused(), "shell not focused");
      if (mode === "second") {
        await key("Tab");
        await until(
          () =>
            js(
              'document.querySelector("[data-active=true]")?.innerText.includes("Beta")',
            ),
          "second member not focused",
        );
        await key("Enter");
        await until(
          () => site('document.querySelector("input[value=second]").checked'),
          "second member not chosen",
        );
      } else {
        if (mode === "unchanged") await site("window.stay=true");
        await key("Tab");
        await key("Tab");
      }
      await until(
        () =>
          js(
            'document.querySelector("[data-active=true]")?.innerText.includes("Continue")',
          ),
        "Continue not focused",
      );
      assert.equal(
        await site("record.submissions.length"),
        0,
        "choice must not submit",
      );
      const rev = await js("state.surface.rev");
      if (mode === "blocked") {
        await site(
          'const blocker=document.createElement("div");blocker.style.cssText="position:fixed;inset:0;z-index:5000";document.body.append(blocker);true',
        );
        await key("Enter");
        await until(
          () => js('document.body.innerText.includes("Button covered")'),
          "no blocked control feedback",
        );
        assert.equal(await site("record.submissions.length"), 0);
        console.log("PASS blocked button submits nothing");
        continue;
      }
      if (mode === "mouse") {
        const point = await js(
          '(()=>{const r=document.querySelector("[data-active=true]").getBoundingClientRect();return {x:Math.floor(r.x+r.width/2),y:Math.floor(r.y+r.height/2)}})()',
        );
        await wait(175);
        for (const type of ["mouseDown", "mouseUp"])
          shell.sendInputEvent({
            type,
            ...point,
            button: "left",
            clickCount: 1,
          });
      } else if (mode === "gamepad") {
        await js(
          'window.keys=[];navigator.getGamepads=()=>[{mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:18},(_,i)=>({pressed:keys.includes(i)}))}];true',
        );
        await wait(150);
        await js("keys=[0];true");
        await wait(250);
        await js("keys=[];true");
      } else await key("Enter");
      await until(
        () => site("record.submissions.length>0"),
        "Continue never submitted",
      );
      await wait(500);
      const record = await site("record");
      console.log(mode, JSON.stringify(record));
      assert.deepEqual(
        record.events,
        ["pointerdown", "pointerup", "click"],
        "one pointer sequence per confirmation",
      );
      assert.deepEqual(
        record.submissions,
        [["start", "start", mode === "second" ? "second" : "first"]],
        "focus, submitter, party",
      );
      if (mode === "unchanged") {
        assert.equal(await js("state.surface.submitting"), true);
        await key("Enter");
        await until(
          () => js('document.body.innerText.includes("try keyboard input")'),
          "missing unchanged feedback",
        );
        assert.equal(
          await js("state.surface.rev"),
          rev,
          "unchanged form must not generate a new revision",
        );
        assert.equal(
          await site("record.submissions.length"),
          1,
          "never retry silently",
        );
        await site("window.stay=false;window.allowKeyboard=true");
        await key("Enter");
        await until(
          () => js('state.surface?.kind==="attack"'),
          "explicit Enter alternative failed",
        );
        assert.deepEqual(await site("record.events"), [
          "pointerdown",
          "pointerup",
          "click",
          "click",
        ]);
        assert.equal(await site("record.submissions.length"), 2);
        console.log("PASS no implicit retry, explicit keyboard activation");
      } else {
        await until(
          () => js('state.surface?.kind==="attack"'),
          "action screen missing",
        );
      }
      console.log("PASS", mode);
    }
    app.exit(0);
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
const root =
  process.env.VC_TEST_PACKAGE === "1"
    ? "../release/VortexCouch/resources/app.asar/desktop/"
    : "../desktop/";
require(root + "main.cjs");
