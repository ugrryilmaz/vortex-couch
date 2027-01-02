const { app, session, BaseWindow } = require("electron");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const fixture = require("./fixtures.cjs");
const assert = require("node:assert/strict");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(f) {
  for (let i = 0; i < 75; i++) {
    if (await f()) return;
    await wait(60);
  }
  throw Error("Timeout: " + f.toString());
}
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vortex-test-")));
let shell, web, view, latest;
app
  .whenReady()
  .then(async () => {
    const ses = session.fromPartition("persist:vortex");
    let verification = false;
    const requests = [];
    const countPath = (path) => requests.filter((x) => x === path).length;
    ses.protocol.handle("https", (req) => {
      requests.push(new URL(req.url).pathname);
      return new Response(fixture(req.url, verification), {
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      });
    });
    await until(() => BaseWindow.getAllWindows().length);
    const win = BaseWindow.getAllWindows()[0];
    shell = win.contentView.children[1].webContents;
    view = win.contentView.children[0];
    web = view.webContents;
    const js = (code) => shell.executeJavaScript(code),
      site = (code) => web.executeJavaScript(code);
    for (const wc of [shell, web]) {
      wc.on("preload-error", (_e, _file, err) => console.error(err));
      wc.on("console-message", (d) => {
        if (d.level === "error") console.log(d.message);
      });
    }
    await until(() => js("!!document.querySelector('.hero')"));
    win.focus();
    shell.focus();
    const width = Number(process.env.VC_WIDTH || 1920);
    // Ozone headless has no window manager. Verify the native transitions on
    // a normal desktop, and use exact content sizes for the fixture controls.
    if (win.isFullScreen()) {
      win.setFullScreen(false);
      await until(() => !win.isFullScreen());
      app.emit("second-instance");
      await until(() => win.isFullScreen());
      win.setFullScreen(false);
      await until(() => !win.isFullScreen());
      console.log("PASS: desktop full-screen launch and second instance");
    } else {
      assert.notEqual(
        process.platform,
        "win32",
        "Windows should start in full screen",
      );
      console.log(
        "Native fullscreen unavailable in this environment. Testing fixed resolutions.",
      );
    }
    win.setContentSize(width, (width * 9) / 16);
    await wait(400);
    const key = async (k, wc = shell, delay = width >= 3000 ? 300 : 170) => {
      wc.sendInputEvent({ type: "keyDown", keyCode: k });
      if (k === "Enter" && wc === web)
        wc.sendInputEvent({ type: "char", keyCode: "\r" });
      wc.sendInputEvent({ type: "keyUp", keyCode: k });
      await wait(delay);
    };
    const see = async (s) => {
      latest = s;
      await until(() =>
        js(
          "document.body.innerText.toLowerCase().includes(" +
            JSON.stringify(s.toLowerCase()) +
            ")",
        ),
      );
      assert.equal(
        win.contentView.children[1].getVisible(),
        true,
        "The local interface must remain in front of the site",
      );
      assert.equal(
        await js('document.body.innerText.includes("OLD NAV")'),
        false,
      );
    };
    const snap = async (name, wc = shell) => {
      if (!process.env.VC_CAPTURE) return;
      await wait(250);
      const img = await wc.capturePage();
      fs.writeFileSync(
        path.join(process.env.VC_CAPTURE, "vc-" + name + ".png"),
        img.resize({ width: 1000 }).toPNG(),
      );
    };
    await js(
      "window.log=[];window.couch.listen(v=>window.log.push(JSON.stringify(v)));true",
    );
    await snap("home");
    await key("T");
    await see("Explore");
    assert.ok(!web.getURL() || web.getURL() === "about:blank");
    assert.equal(
      await js('document.body.innerText.includes("Input test")'),
      false,
    );
    console.log(
      "PASS: no offline content and no catalogue opened before sign-in",
    );
    await key("Q");
    await see("Sign in");
    await snap("system");
    await key("Enter");
    await until(() => view.getVisible() && web.getURL().endsWith("/login/"));
    await until(() => site('document.activeElement.name==="myusername"'));
    assert.ok(
      await site('document.documentElement.classList.contains("vc-auth")'),
    );
    assert.ok(
      await site(
        'getComputedStyle(document.querySelector("nav")).display==="none"',
      ),
    );
    assert.equal(await site("typeof window.couch"), "undefined");
    assert.equal(await site("typeof require"), "undefined");
    await snap("login", web);
    await until(() =>
      site('document.documentElement.classList.contains("vc-remember")'),
    );
    // Registration can mount an idle challenge outside its form after login paints.
    await site(
      'document.body.append(document.querySelector("#idleCaptcha").content)',
    );
    await wait(650);
    assert.ok(view.getVisible());
    assert.equal(
      await site(
        'document.documentElement.classList.contains("vc-verification")',
      ),
      false,
      "A late hidden registration frame must not trigger sign-in verification",
    );
    assert.ok(
      await site(`document.documentElement.matches(".vc-auth.vc-remember") &&
        document.activeElement.name === "myusername" &&
        ["myusername", "mypassword", "submit"].every(id =>
          document.getElementById(id).checkVisibility({ visibilityProperty: true }))`),
      "A late hidden registration frame must leave the sign-in controls visible and focused",
    );
    await key("F2", web);
    await until(() =>
      site('document.documentElement.classList.contains("vc-osk")'),
    );
    await snap("keyboard", web);
    await key("Enter", web);
    await key("Right", web);
    await key("Enter", web);
    await until(() => site('document.activeElement.value==="qw"'));
    await key("Backspace", web);
    await key("Escape", web);
    await until(() =>
      site(
        'document.activeElement.value==="q" && !document.querySelector(".vc-keyboard")',
      ),
    );
    await web.insertText("EXAMPLE-ONLY");
    await key("Tab", web);
    assert.ok(await site('document.activeElement.type==="password"'));
    await web.insertText("NEVER-FORWARD");
    await key("Enter", web);
    await see("Daily challenge");
    assert.ok(
      await js(
        '!log.join("").includes("NEVER-FORWARD")&&!log.join("").includes("EXAMPLE-ONLY")',
      ),
    );
    await until(() =>
      fs.existsSync(
        path.join(app.getPath("userData"), "automatic-sign-in.bin"),
      ),
    );
    console.log(
      "PASS: styled sign-in, isolated inputs, on-screen keyboard, confirmed save",
    );
    await key("F1");
    await key("Q");
    await see("On · Saved");
    await key("Enter");
    await until(() => web.getURL().endsWith("/dashboard/"));
    await see("Daily challenge");
    assert.ok(await js('!log.join("").includes("NEVER-FORWARD")'));
    console.log("PASS: automatic sign-in with in-memory test provider");
    await key("F1");
    await see("Resume last screen");
    await key("Enter");
    await until(() => view.getVisible() && web.getURL().endsWith("/map/live"));
    await until(() =>
      site('document.readyState==="complete"&&document.hasFocus()'),
    );
    // Wait for the previously hidden map view to produce its first frame.
    await site(
      "new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))",
    );
    await until(() => win.isFocused() && web.isFocused());
    await key("Left", web);
    await until(() => site('document.title==="Left"'));
    await key("Space", web);
    await see("Select a Pokémon to battle");
    await see("Bunnelby");
    await until(() =>
      js('document.getElementById("root").dataset.inline==="4"'),
    );
    assert.ok(
      await site(
        'originals.length===4&&originals.every(i=>i.isConnected&&i.matches(":popover-open"))',
      ),
    );
    assert.ok(
      await js(
        '!document.querySelector("img[src*=svg]") && !log.join("").includes("data:image")',
      ),
    );
    await wait(150);
    const centers = await js(
      'Array.from(document.querySelectorAll("[data-media]"),el=>{const b=el.getBoundingClientRect();return [Math.floor(b.x+b.width/2),Math.floor(b.y+b.height/2)]})',
    );
    // Layout IPC may finish before the compositor presents the new frame.
    // Poll the rendered pixels of the synthetic swatches, not just DOM state.
    let screen, alpha, back;
    for (let frame = 0; frame < 8; frame++) {
      screen = await shell.capturePage();
      alpha = screen.toBitmap();
      back = (await web.capturePage()).toBitmap();
      if (
        centers.every(([x, y]) => {
          const p = 4 * (screen.getSize().width * y + x);
          return (
            alpha[p + 3] === 0 && Math.max(...back.subarray(p, p + 3)) > 100
          );
        })
      )
        break;
      await wait(135);
    }
    assert.equal(centers.length, 4);
    assert.ok(
      await js(
        'Array.from(document.querySelectorAll("[data-media]")).every(el=>Math.abs(el.clientWidth-el.clientHeight)<=1)',
      ),
      "Image slots should stay circular",
    );
    assert.equal(alpha[3], 255);
    for (const [x, y] of centers) {
      const pixel = 4 * (screen.getSize().width * y + x);
      assert.equal(alpha[pixel + 3], 0, "center must show the active document");
      assert.ok(
        Math.max(...back.subarray(pixel, pixel + 3)) > 100,
        "center must match a test swatch",
      );
    }
    await snap("positioned", web);
    await snap("team");
    console.log(
      "PASS: original image nodes remain on the live document, four slots, no image bytes in snapshots",
    );
    await key("Right");
    await key("Enter");
    await until(() =>
      site(
        'document.querySelector(".card.selected").innerText.includes("Pidgey")',
      ),
    );
    assert.equal(
      await site('!!document.querySelector("#attackSelection")'),
      false,
    );
    await until(() =>
      js(
        'document.querySelector("[data-active=true]")?.innerText.toLowerCase().includes("continue")',
      ),
    );
    await key("Enter");
    await see("Select an Attack");
    assert.deepEqual(
      await js(
        '[...document.querySelectorAll(".battle-option .move-type")].map(icon=>icon.dataset.element)',
      ),
      ["normal", "flying", "ground", "normal"],
    );
    await until(() =>
      js('document.getElementById("root").dataset.inline==="1"'),
    );
    await snap("attack");
    await key("H");
    await until(() => !view.getVisible());
    await key("Escape");
    await until(() =>
      js('document.getElementById("root").dataset.inline==="1"'),
    );
    await key("Down");
    await key("Down");
    await key("Down");
    await until(() =>
      js(
        'document.querySelector("[data-active=true]")?.innerText.includes("Potion")',
      ),
    );
    await key("Enter");
    await until(() => site('document.querySelector("[name=item]").checked'));
    assert.notEqual(web.getTitle(), "Item submitted");
    await until(() =>
      js(
        'document.querySelector("[data-active=true]")?.innerText.toLowerCase().includes("use item")',
      ),
    );
    await key("Tab");
    await key("Right");
    await key("Enter");
    await until(() =>
      site('document.querySelectorAll("[name=attack]")[1].checked'),
    );
    assert.notEqual(web.getTitle(), "Item submitted");
    await until(() =>
      js(
        'document.querySelector("[data-active=true]")?.innerText.toLowerCase().includes("attack!")',
      ),
    );
    await key("F1");
    await see("Resume last screen");
    await key("R");
    await see("Select an Attack");
    await key("Enter");
    await until(() =>
      js(
        'document.querySelector("[data-active=true]")?.innerText.toLowerCase().includes("attack!")',
      ),
    );
    await key("Enter");
    await see("used Gust");
    await snap("turn");
    await key("Enter");
    await see("Return to the Map");
    await snap("result");
    await key("Enter");
    await until(() => view.getVisible() && web.getURL().endsWith("/map/live"));
    console.log(
      "PASS: keyboard map → team → move → separate submit → report → return, resume",
    );
    await key("Escape", web);
    await see("Resume last screen");
    await key("Down");
    await key("Enter");
    await see("Manage Your");
    await snap("party");
    await key("Escape");
    await key("Down");
    await key("Right");
    await key("Enter");
    await see("Search items");
    await key("Enter");
    await until(() => js('!!document.querySelector(".vc-editor input")'));
    await shell.insertText("sample");
    await key("Enter");
    await until(() =>
      site('document.querySelector("input[type=search]").value==="sample"'),
    );
    await key("Tab");
    await key("Enter");
    await key("Down");
    await key("Enter");
    await until(() =>
      site('document.querySelector("select").selectedIndex===1'),
    );
    assert.equal(await js('log.join("").includes("PRIVATE")'), false);
    await key("Tab");
    await key("Enter");
    await until(() => web.getTitle() === "Filter");
    console.log("PASS: keyboard text, select, button, hidden inputs");
    await key("Escape");
    await key("E");
    await see("Area Pokémon");
    await key("E");
    await key("Enter");
    await see("Indigo");
    // Windows can move focus to a different app during a long 4K run.
    // Restore only the window. The client must focus its own Couch view.
    if (!win.isFocused()) win.focus();
    await until(() => win.isFocused() && shell.isFocused());
    assert.equal(await js("document.hasFocus()"), true);
    // A software-rendered 4K frame can outlast a simulated tap. Hold each
    // state until the focused renderer has actually polled the controller.
    const controller = async (run) => {
      await run(
        'window.buttons=[];window.samples=0;navigator.getGamepads=()=>{samples++;return [{mapping:"standard",axes:[0,0,0,0],buttons:Array.from({length:18},(_,i)=>({pressed:buttons.includes(i)}))}]};true',
      );
      const sample = async (buttons) => {
        await run("buttons=" + JSON.stringify(buttons) + ";samples=0");
        await until(() => run("samples >= 2"));
      };
      return async (...buttons) => {
        if (!win.isFocused()) win.focus();
        await sample([]);
        await sample(buttons);
        await sample([]);
      };
    };
    const press = await controller(js);
    await press(15);
    await until(() =>
      js('document.querySelector(".hot")?.innerText.includes("Johto")'),
    );
    await press(13);
    await until(() =>
      js('document.querySelector(".hot")?.innerText.includes("Brock")'),
    );
    await press(9);
    await see("Resume last screen");
    await press(2);
    await see("Indigo");
    await press(1);
    await see("Resume last screen");
    console.log("PASS: standard gamepad d-pad, Options, resume, circle");
    await until(() =>
      js(
        'document.querySelector(".card.selected h2")?.innerText==="Gym battles"',
      ),
    );
    await press(3);
    await see("Close guide");
    await press(1);
    await until(() => js('!document.querySelector("aside")'));
    await press(1);
    await until(() => js('!!document.querySelector(".hero.selected")'));
    console.log("PASS: Triangle opens the guide, Circle goes back");
    await key("Down");
    await key("Right");
    await key("Right");
    await key("Enter");
    await see("Sample entry");
    assert.equal(countPath("/pokedex/"), 1);
    await until(() =>
      js('document.getElementById("root").dataset.inline==="1"'),
    );
    assert.equal(
      await site("document.querySelectorAll('img[data-vc-inline]').length"),
      1,
    );
    await key("Enter");
    await see("Resume last screen");
    console.log(
      "PASS: read-only screen, no native fallback.",
      await js("[innerWidth,innerHeight]"),
    );
    await key("Q");
    await key("Right");
    await key("Right");
    await key("Enter");
    await see("Sign out on this PC?");
    await press(1);
    await until(() => js('!document.querySelector("aside")'));
    await see("Resume last screen");
    console.log("PASS: Circle cancels sign-out");
    await key("Enter");
    await see("Sign out on this PC?");
    await key("Enter");
    await see("Signed out on this PC.");
    assert.equal(
      fs.existsSync(
        path.join(app.getPath("userData"), "automatic-sign-in.bin"),
      ),
      false,
    );
    assert.equal(view.getVisible(), false);
    assert.equal(await js('!!document.querySelector("[data-media]")'), false);
    await key("Escape");
    await key("Down");
    await key("Right");
    await key("Right");
    const before = requests.length;
    await key("Enter");
    await until(() => view.getVisible() && web.getURL().endsWith("/login/"));
    assert.ok(
      requests
        .slice(before)
        .every((p) => p === "/login/" || p === "/favicon.ico"),
    );
    assert.equal(countPath("/pokedex/"), 1);
    console.log(
      "PASS: after sign-out Pokédex opens sign-in without a catalogue request",
    );
    await wait(250);
    assert.ok(
      await site(
        'document.activeElement.name==="myusername"&&!document.activeElement.value',
      ),
    );
    const isolated = (code) =>
      web.executeJavaScriptInIsolatedWorld(999, [{ code }]);
    const tap = await controller(isolated);
    await tap(0);
    await tap(0);
    await until(() => site('document.activeElement.value==="q"'));
    await tap(5);
    await tap(3);
    await tap(0);
    assert.equal(
      await site(
        'document.activeElement.type==="password"&&document.activeElement.value==="Q"',
      ),
      true,
    );
    await tap(5);
    await until(() => site('document.activeElement.type==="submit"'));
    // Submitting navigates away and destroys this isolated world.
    await isolated("buttons=[0];true");
    await see("Sample entry");
    assert.equal(countPath("/pokedex/"), 2);
    await until(() =>
      js('document.getElementById("root").dataset.inline==="1"'),
    );
    console.log(
      "PASS: requested Pokédex opens once on confirmed sign-in, with in-place list image",
    );
    await until(() =>
      fs.existsSync(
        path.join(app.getPath("userData"), "automatic-sign-in.bin"),
      ),
    );
    console.log(
      "PASS: sign-out clears saved data, login via controller including shift and separate submit",
    );
    verification = true;
    await isolated(
      'Object.defineProperty(navigator,"onLine",{value:false,configurable:true});window.dispatchEvent(new Event("offline"));true',
    );
    await see("Offline. Reconnect");
    await until(() => web.getURL() === "about:blank");
    assert.equal(await js('!!document.querySelector("[data-media]")'), false);
    assert.equal(
      await js(
        "JSON.parse(log.at(-1)).signedIn || JSON.parse(log.at(-1)).hasPage",
      ),
      false,
    );
    assert.equal(view.getVisible(), false);
    console.log(
      "PASS: offline transition drops the current page and slots, keeps saved sign-in",
    );
    await key("Q");
    await see("On · Saved");
    await key("Enter");
    await until(() => view.getVisible() && web.getURL().endsWith("/login/"));
    await wait(650);
    assert.equal(
      await site(`document.documentElement.matches(".vc-auth.vc-verification:not(.vc-unavailable,.vc-remember)") &&
       !document.getElementById('myusername').value &&
       !document.getElementById('mypassword').value &&
       ['.vc-username','.vc-password','.vc-submit','#loginForm .g-recaptcha iframe'].every(css=>{
         const el=document.querySelector(css)
         const b=el.getBoundingClientRect()
         return el.checkVisibility({visibilityProperty:true}) && b.top>=0 && b.bottom<=innerHeight && document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el
       })`),
      true,
      "A login verification must stay interactive without autofill",
    );
    await snap("verification", web);
    await key("F2", web);
    await until(() =>
      site('document.documentElement.classList.contains("vc-osk")'),
    );
    await key("Escape", web);
    assert.ok(
      await site(
        'document.documentElement.matches(".vc-verification:not(.vc-osk)")',
      ),
    );
    console.log(
      "PASS: visible verification keeps the login form and keyboard, pauses autofill",
    );
    app.exit(0);
  })
  .catch(async (err) => {
    console.error(
      err,
      "Last screen:",
      latest,
      web?.getURL(),
      view?.getVisible(),
    );
    console.error(
      await shell
        ?.executeJavaScript(
          '[document.body.innerText.slice(0,450),document.querySelector("[data-active=true]")?.innerText,document.hasFocus(),window.log?.slice(-1)[0]?.slice(0,900)]',
        )
        .catch(() => {}),
    );
    app.exit(1);
  });
const root =
  process.env.VC_TEST_PACKAGE === "1"
    ? "../release/VortexCouch/resources/app.asar/desktop/"
    : "../desktop/";
// Exercise exactly the same flow without accessing a real OS keychain.
const mod = require(root + "account.cjs"),
  create = mod.createAccount;
let opaque;
mod.createAccount = (dir) =>
  create(dir, {
    isAsyncEncryptionAvailable: async () => true,
    encryptStringAsync: async (data) => {
      opaque = data;
      return Buffer.from("mock-reference");
    },
    decryptStringAsync: async (data) => {
      assert.equal(data.toString(), "mock-reference");
      return { result: opaque };
    },
  });
require(root + "main.cjs");
