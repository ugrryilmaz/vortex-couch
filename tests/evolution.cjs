// The isolated game profile receives only local HTML and synthetic image data.
const { app, BaseWindow, session } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

app.setPath(
  "userData",
  fs.mkdtempSync(path.join(os.tmpdir(), "vc-evolution-")),
);
const origin = "https://www.pokemon-vortex.com";
const moves = (third) => ["Poison Sting", "String Shot", third, "Tackle"];

function side(name, third, color) {
  return `<section>
    <img alt="Shadow ${name}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Ccircle cx='48' cy='48' r='36' fill='${color}'/%3E%3C/svg%3E">
    <h4>${name}'s Attacks</h4>
    ${moves(third)
      .map((move) => `<div>${move}</div>`)
      .join("")}
  </section>`;
}

function fixture(visible) {
  return `<h2>Evolve Your Shadow Weedle</h2>
  <div class="alert">Your Shadow Weedle will evolve into Shadow Kakuna.</div>
  <div style="display:flex">
    ${side("Weedle", "Splash", "orchid")}
    ${side("Kakuna", "Harden", "gold")}
  </div>
  <form>
    <p>Replace Weedle’s attacks with Kakuna’s?</p>
    ${
      visible
        ? '<input type="checkbox" id="replace" checked>'
        : `<style>#replace {display:none} label {display:inline-block;width:36px;height:20px;background:gray}</style>
         <input type="checkbox" id="replace"><label for="replace"></label>`
    }
    <input type="submit" id="evolve" value="Evolve">
  </form>
  <script>
    const box = document.querySelector("#replace");
    window.events = [];
    box.onchange = () => events.push(["change", box.checked]);
    document.querySelector("form").onsubmit = event => {
      event.preventDefault();
      events.push([event.submitter?.id, box.checked]);
    };
  </script>`;
}

async function until(check, message) {
  const deadline = Date.now() + 7000;
  do {
    if (await check()) return;
    await wait(55);
  } while (Date.now() < deadline);
  throw new Error(message);
}

app
  .whenReady()
  .then(async () => {
    session.fromPartition("persist:vortex").protocol.handle("https", (req) => {
      const url = new URL(req.url);
      if (url.origin !== origin || req.method !== "GET")
        return new Response(null, { status: 404 });
      const page =
        url.pathname === "/evolve/"
          ? fixture(url.searchParams.has("visible"))
          : "<h2>Dashboard</h2>";
      return new Response(
        `<!doctype html><meta charset="utf-8"><div id="userLink">Offline tester</div><main id="content">${page}</main>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    });
    await until(
      () => BaseWindow.getAllWindows()[0]?.contentView.children.length === 2,
      "Missing test window",
    );
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const shell = panel.webContents;
    const ui = (code) => shell.executeJavaScript(code);
    const site = (code) => game.webContents.executeJavaScript(code);
    const key = (keyCode) => {
      shell.sendInputEvent({ type: "keyDown", keyCode });
      shell.sendInputEvent({ type: "keyUp", keyCode });
    };
    const checked = (value) =>
      ui(
        `!!document.querySelector('.evolution button[role=switch][aria-checked="${value}"]')`,
      );
    const dialog = (choice) =>
      ui(
        `document.querySelector('aside[role=alertdialog] button.hot')?.textContent === "${choice}"`,
      );

    await until(() => ui('!!document.querySelector(".hero")'), "Missing menu");
    win.focus();
    shell.focus();
    await ui(`window.couch.listen(s => { window.state = s });
      window.couch.send("open", "Sign in"); true`);
    await until(
      () => ui('window.state?.signedIn && state.surface?.kind === "page"'),
      "Missing offline dashboard",
    );
    // Wait for actual gamepad polls even when rendering a slow 4K frame.
    await ui(`window.held = -1; window.samples = 0;
      navigator.getGamepads = () => {
        samples++;
        return [{ mapping:"standard", axes:[0,0,0,0],
          buttons:Array.from({length:18}, (_,i) => ({pressed:i === held})) }];
      }; true`);
    const press = async (button) => {
      for (const index of [button, -1]) {
        await ui(`held = ${index}; samples = 0`);
        await until(() => ui("samples >= 2"), "Controller not polled");
      }
    };

    for (const visible of [false, true]) {
      const rev = await ui("state.surface.rev");
      await game.webContents.loadURL(
        origin + "/evolve/" + (visible ? "?visible" : ""),
      );
      await until(
        async () =>
          shell.isFocused() &&
          (await checked(visible)) &&
          (await ui(`state.surface.rev !== ${JSON.stringify(rev)} &&
            !state.surface.busy && document.querySelector("#root").dataset.inline === "2"`)),
        "Missing focused evolution screen, original selection or artwork",
      );
      assert.deepEqual(await site("events"), []);
      if (!visible) {
        const text = await ui('document.querySelector(".evolution").innerText');
        assert.match(text, /Shadow Weedle/i);
        assert.match(text, /Shadow Kakuna/i);
        assert.match(
          await ui('document.querySelector(".evolution-submit")?.textContent'),
          /\bEvolve\b/i,
        );
        assert.equal(
          await ui(`new Set([...document.querySelectorAll(".evolution [data-media]")]
            .map(el => el.dataset.media)).size`),
          2,
          "Both original images should be represented",
        );
        const sides =
          await ui(`[...document.querySelectorAll(".evolution-side")].map(side =>
          [...side.querySelectorAll(".evolution-move")].map(el =>
            [el.textContent.trim(), el.classList.contains("changed"), el.querySelector(".move-type")?.dataset.element]))`);
        assert.equal(sides.length, 2);
        for (const [index, third] of ["Splash", "Harden"].entries()) {
          const expected = moves(third);
          assert.equal(sides[index].length, 4);
          for (const [i, [label, changed, type]] of sides[index].entries()) {
            assert.ok(label.includes(expected[i]), `Missing ${expected[i]}`);
            assert.equal(changed, i === 2);
            assert.equal(type, ["poison", "bug", "normal", "normal"][i]);
          }
        }
        for (const width of [1920, 3840]) {
          const height = (width * 9) / 16;
          panel.setBounds({ x: 0, y: 0, width, height });
          game.setBounds({ x: 0, y: 0, width, height });
          await until(
            () =>
              ui(`innerWidth === ${width} && innerHeight === ${height} &&
              document.querySelector("#root").dataset.inline === "2" &&
              document.querySelector(".evolution").scrollTop === 0 &&
              [...document.querySelectorAll(".evolution .evolution-move, .evolution [data-media], .evolution button[data-action]")].every(el => {
                const r = el.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && r.left >= 0 && r.right <= innerWidth &&
                  r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
              })`),
            `Clipped evolution layout at ${width}x${height}`,
          );
          if (process.env.VC_CAPTURE) {
            await wait(150);
            fs.mkdirSync(process.env.VC_CAPTURE, { recursive: true });
            const image = await shell.capturePage();
            fs.writeFileSync(
              path.join(
                process.env.VC_CAPTURE,
                `evolution-${width}x${height}.png`,
              ),
              image.resize({ width: 1152 }).toPNG(),
            );
          }
        }
      }

      const replace = !visible;
      if (visible) key("Enter");
      else await press(0);
      await until(
        () => checked(replace),
        "Switch did not reflect the original checkbox",
      );
      const toggled = [["change", replace]];
      assert.deepEqual(await site("events"), toggled);
      if (visible) key("Right");
      else await press(15);
      await until(
        () =>
          ui(
            '!!document.querySelector(".evolution-submit[data-action]:is(.hot,[data-active=true])")',
          ),
        "Right did not focus Evolve",
      );
      if (visible) key("Enter");
      else await press(0);
      await until(() => dialog("Cancel"), "Evolve must default to Cancel");
      const confirmation = await ui(
        'document.querySelector("aside").innerText',
      );
      assert.match(confirmation, /Shadow Weedle/i);
      assert.match(confirmation, /Shadow Kakuna/i);
      assert.match(
        confirmation,
        replace ? /replace Splash with Harden/i : /keep Splash/i,
      );
      assert.deepEqual(await site("events"), toggled);
      key("Enter");
      await until(
        () => ui('!document.querySelector("aside")'),
        "Cancel failed",
      );
      assert.deepEqual(await site("events"), toggled);
      assert.ok(await checked(replace));
      key("Enter");
      await until(() => dialog("Cancel"), "Confirmation did not reopen");
      key("Left");
      await until(() => dialog("Continue"), "Left did not focus Continue");
      assert.deepEqual(await site("events"), toggled);
      key("Enter");
      await until(() => site("events.length > 1"), "No explicit submission");
      await wait(250);
      assert.deepEqual(await site("events"), [...toggled, ["evolve", replace]]);
    }
    // One changed page must invalidate an open confirmation, even if both
    // submit controls have exactly the same text.
    await game.webContents.loadURL(origin + "/evolve/");
    await until(() => checked(false), "No fresh evolution screen");
    key("Right");
    await until(
      () => ui('!!document.querySelector(".evolution-submit.hot")'),
      "Missing submit focus",
    );
    key("Enter");
    await until(() => dialog("Cancel"), "Missing confirmation");
    await site(
      'const submit = document.querySelector("#evolve"); submit.after(submit.cloneNode(true));true',
    );
    const blocked = (count) =>
      ui(`!document.querySelector("aside") && !state.surface.evolution &&
      state.surface.actions.filter(a => a.label === "Evolve" && a.disabled && a.warning).length === ${count}`);
    await until(() => blocked(2), "Duplicate submits must both be blocked");
    await site("submit.nextElementSibling.remove(); box.disabled = true");
    await until(() => blocked(1), "Disabled checkbox must block submission");
    await site("box.disabled = false; box.after(box.cloneNode(true));true");
    await until(
      async () =>
        (await blocked(1)) &&
        (await ui('!state.surface.actions.some(a => a.type === "check")')),
      "Ambiguous checkboxes must not be bound",
    );
    await site(
      'box.nextElementSibling.remove(); box.before(document.createElement("form")); box.previousElementSibling.append(box);true',
    );
    await wait(300);
    assert.ok(await blocked(1));
    assert.ok(await ui('!state.surface.actions.some(a => a.type === "check")'));
    await site(
      'submit.before(box);document.querySelector("h4").textContent="Other’s Attacks";true',
    );
    await until(
      () =>
        ui(
          "!state.surface.evolution && state.surface.actions.some(a=>a.warning && !a.disabled)",
        ),
      "Unexpected headings must use the confirmed page fallback",
    );
    assert.deepEqual(await site("events"), []);
    console.log(
      "PASS offline evolution, move comparison, 1080p/4K and separate confirmations",
    );
    app.exit(0);
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });

setTimeout(() => app.exit(1), 45000).unref();
const root =
  process.env.VC_TEST_PACKAGE === "1"
    ? "../release/VortexCouch/resources/app.asar/desktop/"
    : "../desktop/";
require(root + "main.cjs");
