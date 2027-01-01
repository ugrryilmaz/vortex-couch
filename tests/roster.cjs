// Offline roster check using the production bridge and a disposable profile.
const { app, BaseWindow, session } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vc-roster-")));

const members = [
  {
    name: "Pidgeotto",
    level: 33,
    xp: "16,568",
    moves: ["Gust", "Quick Attack", "Fire Punch", "Hidden Power (Ice)"],
    color: "#b68a60",
  },
  {
    name: "Wartortle",
    level: 25,
    xp: "10,210",
    moves: ["Water Gun", "Bite"],
    color: "#7198bc",
  },
];

function swatch(color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="28" fill="${color}"/></svg>`;
  return `<img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">`;
}

function memberCard({ name, level, xp, moves, color }, index) {
  const action = (label, eventName) =>
    `<a href="#" onclick="rosterEvents.push(['${eventName}', ${index}]); return false">${label}</a>`;
  const heading = `<h3>${action(name, "name")}</h3>`;
  return `<article>
    <div>${heading}${swatch(color)}</div>
    <p>Level: ${level}<br>Experience: ${xp}</p>
    <p>Attacks<br>${moves.join("<br>")}</p>
    <p>${action("Evolve Pokémon", "evolve")}</p>
    <p>${action("Change Pokémon’s Attacks", "moves")}</p>
    <p>${action("Edit Pokémon", "edit")}</p>
    <select onchange="rosterEvents.push(['slot', ${index}, this.value])">
      <option selected disabled>Change Slot</option>
      <option value="1">Slot 1</option>
      <option value="2">Slot 2</option>
      <option value="3">Slot 3</option>
    </select>
    <div>${heading}${swatch(color)}</div>
  </article>`;
}

const header =
  '<!doctype html><meta charset="utf-8"><div id="userLink">Offline roster tester</div>';
const roster = `${header}<main id="content">
  <h2>Manage Your Pokémon Team</h2>
  <p><a href="/team/">View Team</a> <a href="/change-team/">Change Team</a> <a target="_blank" href="/saved-teams/">Saved Teams</a></p>
  <p>You can view attacks by clicking on the rotate arrows</p>
  ${members.map(memberCard).join("")}
</main><script>window.rosterEvents = [];</script>`;

async function until(check, description, timeout = 7000) {
  const deadline = Date.now() + timeout;
  do {
    if (await check()) return;
    await wait(60);
  } while (Date.now() < deadline);
  throw new Error(description);
}

app
  .whenReady()
  .then(async () => {
    const requests = [];
    const fixtureSession = session.fromPartition("persist:vortex");
    fixtureSession.protocol.handle("https", (request) => {
      const { pathname } = new URL(request.url);
      if (pathname !== "/favicon.ico") requests.push(pathname);
      return new Response(
        pathname === "/team/"
          ? roster
          : pathname === "/attack-test/"
            ? `${header}<main id="content"><h2>Change Attacks</h2>
          <button>Gust</button><button>Change Slot</button>
          <button>Ember</button><select><option>Change Slot</option><option>2</option></select>
          <button>Hidden Power (Grass) Power: 60 Price: $ 45,000 Accuracy: 100%</button>
          <button data-type="psychic">Sample Power: 50 Price: $ 1 Accuracy: 95%</button>
          <button>Unknown Power: 10 Price: $ 10 Accuracy: 100%</button></main>`
            : `${header}<main id="content"><h2>Dashboard</h2></main>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    });

    await until(
      () => BaseWindow.getAllWindows()[0]?.contentView.children.length === 2,
      "No test window",
    );
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const shell = panel.webContents;
    const web = game.webContents;
    const ui = (code) => shell.executeJavaScript(code);
    const site = (code) => web.executeJavaScript(code);
    const press = async (keyCode) => {
      shell.sendInputEvent({ type: "keyDown", keyCode });
      shell.sendInputEvent({ type: "keyUp", keyCode });
      await wait(150);
    };
    await until(() => ui('!!document.querySelector(".hero")'), "No couch menu");
    const width = Number(process.env.VC_WIDTH || 0);
    if (process.env.VC_WIDTH) {
      assert.ok([1920, 3840].includes(width), "VC_WIDTH must be 1920 or 3840");
      const height = (width * 9) / 16;
      if (
        win.getContentSize()[0] !== width ||
        win.getContentSize()[1] !== height
      ) {
        win.setFullScreen(false);
        await until(() => !win.isFullScreen(), "Could not leave fullscreen");
        await wait(550);
        win.setContentSize(width, height);
      }
      await until(
        () => ui(`innerWidth === ${width} && innerHeight === ${height}`),
        `Expected ${width} × ${height} viewport`,
      );
    }
    win.focus();
    shell.focus();
    await ui('window.couch.send("open", "My team"); true');
    await until(
      () => ui('!!document.querySelector(".roster")'),
      "No team roster",
    );
    await until(() => shell.isFocused(), "No roster input focus");

    const memberButton = (index) =>
      `document.querySelector('.roster button[data-member="${index}"]')`;
    const detailText = () =>
      ui('document.querySelector(".roster-detail")?.innerText || ""');
    async function showMember(index) {
      const member = members[index];
      const other = members[1 - index];
      await until(
        async () => (await detailText()).includes(member.name),
        `Missing details for ${member.name}`,
      );
      const detail = await detailText();
      for (const value of [String(member.level), member.xp, ...member.moves])
        assert.ok(
          detail.includes(value),
          `Missing ${member.name} detail ${value}`,
        );
      assert.ok(
        !detail.includes(other.moves[0]),
        "The details contain another member's move",
      );
      const actionLabels =
        await ui(`[...document.querySelectorAll(".roster-detail button[data-action]")]
      .map(button => button.getAttribute("aria-label") || "")`);
      assert.ok(
        actionLabels.length >= 2 &&
          actionLabels.every(
            (label) =>
              label.includes(member.name) && !label.includes(other.name),
          ),
        "Actions must identify the selected member",
      );
    }

    async function capture(label) {
      if (!process.env.VC_CAPTURE) return;
      await wait(300);
      const size = await ui("`${innerWidth}x${innerHeight}`");
      fs.mkdirSync(process.env.VC_CAPTURE, { recursive: true });
      fs.writeFileSync(
        path.join(process.env.VC_CAPTURE, `vc-roster-${size}-${label}.png`),
        (await shell.capturePage()).toPNG(),
      );
    }

    assert.deepEqual(
      await ui(
        '[...document.querySelectorAll(".roster button[data-member]")].map(button => button.dataset.member)',
      ),
      ["0", "1"],
    );
    assert.match(
      await ui(
        'document.querySelector(\'.roster [aria-current="page"]\')?.textContent || ""',
      ),
      /view team/i,
    );
    assert.ok(
      await ui(
        '!document.querySelector(\'.roster [aria-current="page"]\')?.matches("button, a[href]")',
      ),
      "View Team should be a static current-tab label",
    );
    await showMember(0);
    const badges = () =>
      ui(
        '[...document.querySelectorAll(".move-type")].map(el=>el.dataset.element)',
      );
    assert.deepEqual(await badges(), ["flying", "normal", "fire", "ice"]);
    assert.equal(
      await ui('document.querySelectorAll(".roster-detail button").length'),
      4,
    );
    await capture("initial");

    await ui(`${memberButton(1)}.click(); true`);
    await showMember(1);
    assert.deepEqual(await badges(), ["water", "dark"]);
    await ui(`${memberButton(0)}.click(); true`);
    await showMember(0);
    await press("Down");
    await press("Enter");
    await showMember(1);
    assert.deepEqual(
      await site("rosterEvents"),
      [],
      "Selecting roster members dispatched a site action",
    );
    await capture("second");
    await press("Right");
    assert.ok(await ui('!!document.querySelector(".roster-controls .hot")'));
    await press("Left");
    assert.ok(await ui(`${memberButton(1)}.classList.contains("hot")`));

    async function activateAction(pattern) {
      assert.ok(
        await ui(`(() => {
      const button = [...document.querySelectorAll(".roster-detail button[data-action]")]
        .find(button => ${pattern}.test(button.textContent) && !button.disabled);
      button?.click();
      return !!button;
    })()`),
        `Missing enabled roster action ${pattern}`,
      );
    }

    await activateAction(/change slot/i);
    await until(
      () =>
        ui(
          'document.querySelector(".vc-editor h2")?.textContent.includes("Wartortle")',
        ),
      "Slot editor should identify Wartortle",
    );
    assert.deepEqual(
      await site("rosterEvents"),
      [],
      "Opening the editor should leave both slots unchanged",
    );
    await press("Down");
    await press("Enter");
    await until(
      () => site("rosterEvents.length === 1"),
      "Slot change did not dispatch exactly once",
    );
    assert.deepEqual(await site("rosterEvents"), [["slot", 1, "2"]]);
    assert.deepEqual(
      await site(
        '[...document.querySelectorAll("select")].map(select => select.selectedIndex)',
      ),
      [0, 2],
    );
    await showMember(1);
    await until(
      () =>
        ui(
          '!document.querySelector(".desk-hint").textContent.includes("Waiting")',
        ),
      "Slot control still waiting",
    );
    await activateAction(/\bedit\b/i);
    await until(
      () =>
        ui(
          '/no visible change/i.test(document.querySelector(".desk-hint")?.textContent)',
        ),
      "Unchanged action did not surface feedback",
      4000,
    );
    await wait(300);
    assert.deepEqual(
      await site("rosterEvents"),
      [
        ["slot", 1, "2"],
        ["edit", 1],
      ],
      "Edit must dispatch once to the selected member",
    );
    assert.deepEqual(
      requests.filter((request) => request !== "/login/"),
      ["/team/"],
      "Roster interactions must stay on the current fixture page",
    );
    await activateAction(/change slot/i);
    await until(
      () => ui('!!document.querySelector(".vc-editor")'),
      "Missing second editor",
    );
    await site(
      'document.querySelector("main").append(document.querySelector("article"));true',
    );
    await until(
      () => ui('!document.querySelector(".vc-editor")'),
      "Slot editor stayed open after reorder",
    );
    assert.ok(await ui('!!document.querySelector(".roster-list .hot")'));
    await press("Enter");
    assert.ok(await ui('!document.querySelector(".vc-editor")'));
    assert.equal(await site("rosterEvents.length"), 2);
    await ui(
      '[...document.querySelectorAll(".roster-bar button")].find(b=>b.textContent.includes("Saved Teams")).click();true',
    );
    await until(
      () => web.getURL().endsWith("/saved-teams/"),
      "Same-site link not opened in the team view",
    );
    assert.equal(requests.filter((p) => p === "/saved-teams/").length, 1);
    console.log(
      "PASS offline roster details, keyboard selection, per-member slot change and single edit dispatch",
    );
    await web.loadURL("https://www.pokemon-vortex.com/attack-test/");
    await until(
      () => ui('!!document.querySelector(".reader-actions .move-type")'),
      "Missing type icons",
    );
    assert.deepEqual(await badges(), ["flying", "fire", "grass", "psychic"]);
    assert.ok(
      await ui(
        'document.body.innerText.includes("Change slot · Gust") && document.body.innerText.includes("Change slot · Ember")',
      ),
    );
    console.log(
      "PASS named slot actions, typed variants and explicit type metadata",
    );
    win.close();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });

setTimeout(() => app.exit(1), 30000).unref();
require("../desktop/main.cjs");
