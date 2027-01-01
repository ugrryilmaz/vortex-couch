// Exercise the production bridge against invented HTTPS pages in a disposable profile.
const { app, BaseWindow, session } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vc-pages-")));

const origin = "https://www.pokemon-vortex.com";
const notice =
  "New accounts do not have access to social game features. As your account ages, social features will become available automatically.";
const ballNames = ["Poké Ball", "Ultra Ball"];
const members = ["Pidgeotto", "Wartortle", "Wartortle"];
const management = [
  "Evolve Pokémon",
  "Change Pokémon’s Attacks",
  "Edit Pokémon",
  "Put Pokémon up for Trade",
  "Sell Pokémon",
  "Release Pokémon",
];

const eventButton = (label, target) =>
  `<button type="button" onclick="pageEvents.push([${target}, this.textContent])">${label}</button>`;
const inventoryRows = ballNames.map(
  (
    name,
    i,
  ) => `<tr><td><img width="24" height="24" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Ccircle cx='12' cy='12' r='10' fill='${i ? "orange" : "red"}'/%3E%3C/svg%3E"> ${name}</td><td>3</td>
    <td>${eventButton("Pokémart", i)} ${eventButton("PokéBay", i)}</td>
    <td><select onchange="pageEvents.push([${i}, this.value])">
      <option>1</option><option>2</option>
    </select> ${eventButton("PokéBay", i)}</td></tr>`,
);
const collectionCards = members.map((name, i) => {
  const face = `<h3><a href="#" onclick="pageEvents.push([${i}, 'face']); return false">${name}</a></h3>`;
  return `<article>${face}
    <p>Level: ${i === 2 ? 12 : 33}</p><p>Experience: 16,568</p>
    ${management.map((label) => eventButton(label, i)).join(" ")}
    ${face}</article>`;
});
const pages = {
  "/login/": "<h2>Dashboard</h2>",
  "/inventory/": `<h2>Inventory</h2><table>
    <thead><tr><th>Item</th><th>Quantity</th><th>Buy</th><th>Sell</th></tr></thead>
    <tbody>${inventoryRows.join("")}</tbody></table>`,
  "/pokedex/": `<h2>Pokédex</h2>
    <h3><a href="/pokedex/pidgeotto/">Pidgeotto</a></h3><p>Flying type</p>
    <h3><a href="/pokedex/wartortle/">Wartortle</a></h3><p>Water type</p>`,
  "/special-battles/": `<h2>Special battles</h2><div id="ajax">
    ${eventButton("Team Rocket", 0)} ${eventButton("Team Aqua", 1)}
    <a href="/special-battles/rules/">Special battle rules</a></div>`,
  "/season-battle-tower/":
    '<h2>Season tower</h2><div id="ajax"><button>Battle!</button><button>View Seasonal Leaderboard</button></div>',
  "/battle-search/": `<h2>Trainer battle</h2><div id="ajax">
    <form onsubmit="event.preventDefault(); pageEvents.push('search')">
      <h3>Search</h3><select><option>Username</option></select>
      <input type="text"><button>Battle!</button></form>
    <form onsubmit="event.preventDefault(); pageEvents.push('random')">
      <h3>Random</h3><select><option>6 Pokémon Team</option></select>
      <select><option>Global</option></select><button>Battle!</button></form>
    <table><tr><th>Training Account</th><th>Your Pokémon Type</th><th>Options</th></tr>
      <tr><td>Example Trainer</td><td>Water</td><td>
      ${eventButton("Battle", 0)} ${eventButton("Battle", 1)}</td></tr></table></div>`,
  "/saved-teams/": `<h2>Saved teams</h2>${[0, 1]
    .map(
      (i) =>
        `<article><h3>Unnamed Team</h3>${eventButton("Save Team", i)}</article>`,
    )
    .join("")}`,
  "/messages/": `<h2>Messages</h2><p>${notice}</p>`,
  "/change-team/": `<h2>Change team</h2>
    <button>\uf002</button><div>Filter: <select><option>All Pokémon</option></select>
    Order: <select><option>Alphabetical</option></select></div>
    <h4>ID: switch-h</h4><button>\uf060 Switch \uf061</button>`,
  "/fossil-lab/": `<h2>Fossil lab</h2><h3>Fossilized Bird</h3>
    <button disabled>Restore</button><button>Auctions</button><button>Auctions</button>`,
  "/sidequests/":
    '<h2>Sidequests</h2><a href="https://example.invalid/">Wiki page</a><button>Battle</button>',
  "/your-pokemon/": `<h2>All Pokémon</h2>
    <input type="search" placeholder="Search for a Pokémon">${eventButton("\uf002", 0)}
    <div>Order: <select><option>Numerical</option></select>
    Filter: <select><option>All</option></select></div>
    ${collectionCards.join("")}<a href="/your-pokemon/?page=2">Next page</a>`,
};

async function until(check, message) {
  const deadline = Date.now() + 7000;
  do {
    if (await check()) return;
    await wait(60);
  } while (Date.now() < deadline);
  throw new Error(message);
}

app
  .whenReady()
  .then(async () => {
    const requests = [];
    session
      .fromPartition("persist:vortex")
      .protocol.handle("https", (request) => {
        const url = new URL(request.url);
        if (url.pathname === "/favicon.ico")
          return new Response(null, { status: 404 });
        requests.push(
          `${request.method} ${url.origin}${url.pathname}${url.search}`,
        );
        if (
          url.origin !== origin ||
          request.method !== "GET" ||
          !Object.hasOwn(pages, url.pathname)
        )
          return new Response(null, { status: 404 });
        return new Response(
          `<!doctype html><meta charset="utf-8"><div id="userLink">Offline page tester</div>
      <main id="content">${pages[url.pathname]}</main><script>window.pageEvents = []</script>`,
          { headers: { "Content-Type": "text/html; charset=utf-8" } },
        );
      });

    await until(
      () => BaseWindow.getAllWindows()[0]?.contentView.children.length === 2,
      "No test window",
    );
    const win = BaseWindow.getAllWindows()[0];
    const [game, panel] = win.contentView.children;
    const web = game.webContents;
    const shell = panel.webContents;
    const ui = (code) => shell.executeJavaScript(code);
    const site = (code) => web.executeJavaScript(code);
    await until(() => ui('!!document.querySelector(".hero")'), "No couch menu");

    if (process.env.VC_WIDTH) {
      const width = Number(process.env.VC_WIDTH);
      assert.ok([1920, 3840].includes(width), "VC_WIDTH must be 1920 or 3840");
      const height = (width * 9) / 16;
      const [currentWidth, currentHeight] = win.getContentSize();
      if (currentWidth !== width || currentHeight !== height) {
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

    async function capture(label) {
      if (!process.env.VC_CAPTURE) return;
      await wait(300);
      const size = await ui("`${innerWidth}x${innerHeight}`");
      fs.mkdirSync(process.env.VC_CAPTURE, { recursive: true });
      fs.writeFileSync(
        path.join(process.env.VC_CAPTURE, `vc-pages-${size}-${label}.png`),
        (await shell.capturePage()).toPNG(),
      );
    }

    await ui(
      `window.couch.listen(state => { window.lastPageState = state; }); true`,
    );
    const surface = () => ui("window.lastPageState?.surface ?? null");
    async function settled(route, title, start) {
      const url = origin + route;
      const previous = (await surface())?.rev;
      await start(url);
      await until(async () => {
        if (web.getURL() !== url) return false;
        const current = await surface();
        return (
          current &&
          current.rev !== previous &&
          !current.busy &&
          !current.submitting
        );
      }, `No settled surface for ${route}`);
      const current = await surface();
      assert.equal(
        current.kind,
        "page",
        `${route} should use the page surface`,
      );
      assert.equal(
        current.title,
        title,
        `Unexpected surface title for ${route}`,
      );
      await until(
        () =>
          ui(
            `document.querySelector(".desk-body h2")?.textContent === ${JSON.stringify(title)}`,
          ),
        `No visible page title for ${route}`,
      );
      return current.actions;
    }
    const load = (route, title) =>
      settled(route, title, (url) => web.loadURL(url));
    const contents = (selector) =>
      ui(
        `document.querySelector(${JSON.stringify(selector)})?.innerText || ""`,
      );
    const control = (action) =>
      `.reader-actions button[data-action="${action.id}"]`;
    const click = async (selector, label) => {
      assert.ok(
        await ui(`(() => {
        const label = ${JSON.stringify(label)};
        const button = [...document.querySelectorAll(${JSON.stringify(selector)})]
          .find(button => !label || button.textContent.trim() === label);
        if (!button || button.disabled) return false;
        button.click(); return true; })()`),
        `Missing enabled control ${label ?? selector}`,
      );
    };

    win.focus();
    shell.focus();
    const inventory = await settled("/inventory/", "Inventory", () =>
      ui('window.couch.send("open", "Inventory"); true'),
    );
    for (const name of ballNames) {
      const row = inventory.filter((a) => a.context === name);
      assert.deepEqual(
        row.map(({ label, column }) => [label, column]),
        [
          ["Buy at Pokémart", "Buy"],
          ["Buy on PokéBay", "Buy"],
          ["Quantity to sell", "Sell"],
          ["Sell on PokéBay", "Sell"],
        ],
      );
      for (const action of row)
        assert.ok((await contents(control(action))).includes(name));
    }
    await until(
      () => ui('document.getElementById("root").dataset.inline==="10"'),
      "The two item images must fill all ten visible placements",
    );
    assert.equal(
      await site(
        'document.querySelectorAll("div[data-vc-inline] canvas").length',
      ),
      8,
    );
    await capture("inventory");
    assert.match(await contents(".reader-notes"), /Ultra Ball · Quantity 3/);
    await until(
      () =>
        ui(
          'document.querySelectorAll(".reader-actions [data-media]").length===8',
        ),
      "Item images missing from inventory actions",
    );
    const quantity = inventory.find(
      (a) => a.type === "select" && a.context === ballNames[1],
    );
    assert.ok(quantity, "Missing Ultra Ball quantity");
    await click(control(quantity));
    await until(
      async () => (await contents(".vc-editor h2")).includes(ballNames[1]),
      "Quantity editor should identify Ultra Ball",
    );
    assert.deepEqual(await site("pageEvents"), []);
    await until(
      () => site('!document.querySelector("div[data-vc-inline] canvas")'),
      "Mirrors still present behind the quantity editor",
    );
    await click(".vc-option:nth-child(2)");
    await until(
      () => site("pageEvents.length === 1"),
      "Quantity change was not dispatched",
    );
    assert.deepEqual(await site("pageEvents"), [[1, "2"]]);
    assert.deepEqual(
      await site(
        '[...document.querySelectorAll("select")].map(el => el.value)',
      ),
      ["1", "2"],
    );

    const pokedex = await load("/pokedex/", "Pokédex");
    const entry = pokedex.find((a) => a.label === members[1]);
    assert.ok(entry, "Missing Wartortle entry");
    assert.doesNotMatch(
      [entry.detail, entry.context, await contents(control(entry))].join(" "),
      /Pidgeotto/,
    );

    const special = await load("/special-battles/", "Special battles");
    assert.equal(special[0].section, "Teams");
    assert.deepEqual(
      special.map((a) => a.label),
      ["Team Rocket", "Team Aqua", "Special battle rules"],
    );

    const tower = await load("/season-battle-tower/", "Season tower");
    assert.deepEqual(
      tower.map((a) => a.section),
      ["Challenge", "Rankings"],
    );
    const trainer = await load("/battle-search/", "Trainer battle");
    assert.deepEqual(
      trainer.filter((a) => a.type === "select").map((a) => a.options),
      [["Username"], ["6 Pokémon Team"], ["Global"]],
    );
    assert.equal(trainer.filter((a) => a.type === "text").length, 1);
    const submissions = trainer.filter(
      (a) => a.type === "button" && /Battle!/.test(a.label),
    );
    assert.equal(submissions.length, 2);
    await Promise.all(
      ["Search", "Random"].map(async (name, i) => {
        const text = await contents(control(submissions[i]));
        assert.ok(text.includes(name), `Missing ${name} context in ${text}`);
      }),
    );
    const opponents = trainer.filter(
      (a) =>
        a.type === "button" &&
        /Battle/.test(a.label) &&
        !/Battle!/.test(a.label),
    );
    assert.equal(opponents.length, 2);
    for (const action of opponents)
      assert.match(await contents(control(action)), /Example Trainer/);
    assert.deepEqual(await site("pageEvents"), []);
    await capture("trainer");
    assert.match(
      await contents(".reader-notes"),
      /Example Trainer · Your type Water/,
    );
    assert.doesNotMatch(await contents(".reader-notes"), /Type Options/);

    const saved = await load("/saved-teams/", "Saved teams");
    const saves = saved.filter((a) => /Save Team/i.test(a.label));
    assert.equal(saves.length, 2);
    const saveLabels = await Promise.all(
      saves.map((a) => contents(control(a))),
    );
    assert.ok(saveLabels.every((label) => /Save Team/i.test(label)));
    assert.notEqual(
      saveLabels[0],
      saveLabels[1],
      "Duplicate team names need distinct save controls",
    );

    const messages = await load("/messages/", "Messages");
    assert.deepEqual(messages, []);
    assert.ok((await contents(".desk-body")).includes(notice));
    assert.doesNotMatch(await contents(".desk-hint"), /No available controls/i);
    assert.ok((await contents(".reader-notes")).includes("Back to menu"));
    const change = await load("/change-team/", "Change team");
    assert.deepEqual(
      change.map((a) => a.label),
      ["Search", "Filter", "Order by", "Switch"],
    );
    assert.doesNotMatch(await contents(control(change[3])), /switch-h/);
    const fossils = await load("/fossil-lab/", "Fossil lab");
    assert.match(await contents(control(fossils[0])), /Unavailable/);
    assert.match(await contents(control(fossils[1])), /Fossilized Bird/);
    assert.notEqual(
      await contents(control(fossils[1])),
      await contents(control(fossils[2])),
    );
    const quest = await load("/sidequests/", "Sidequests");
    assert.ok(quest[0].disabled && !quest[1].disabled);
    assert.match(await contents(control(quest[0])), /External link/);

    await load("/your-pokemon/", "All Pokémon");
    const collection = ".roster.collection";
    assert.ok(
      await ui(`!!document.querySelector("${collection}")`),
      "Missing collection roster",
    );
    const navigation = await contents(".collection .roster-bar");
    for (const label of ["Search", "Order", "Filter", "Next page"])
      assert.ok(
        navigation.includes(label),
        `Missing collection control ${label}`,
      );
    await click(`${collection} [data-member="1"]`);
    await until(
      async () =>
        (await contents(".collection .roster-detail h3")) === members[1],
      "Selecting the second collection member should show Wartortle",
    );
    const detail = await contents(".collection .roster-detail");
    for (const line of ["Level: 33", "Experience: 16,568"])
      assert.ok(detail.includes(line), `Missing Wartortle stat ${line}`);
    await capture("collection");
    await click('.collection .roster-controls button[aria-label^="Release"]');
    await until(
      async () => (await contents("aside")).includes(members[1]),
      "Release should open a confirmation naming Wartortle",
    );
    assert.deepEqual(await site("pageEvents"), []);
    await capture("release");
    await click("aside button", "Cancel");
    await until(
      () => ui('!document.querySelector("aside")'),
      "Release confirmation stayed open",
    );
    await wait(150);
    assert.deepEqual(
      await site("pageEvents"),
      [],
      "Cancel should leave the collection unchanged",
    );
    await click('.collection [data-member="2"]');
    await until(
      async () => (await contents(".roster-detail")).includes("Level: 12"),
      "Same-name card did not change",
    );
    await click('.collection .roster-controls button[aria-label^="Sell"]');
    await until(
      async () => (await contents("aside")).includes("#03"),
      "Missing member position in confirmation",
    );
    await ui(
      'window.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter"})); true',
    );
    await until(
      () => ui('!document.querySelector("aside")'),
      "Default did not cancel",
    );
    assert.deepEqual(await site("pageEvents"), []);
    await click('.collection .roster-controls button[aria-label^="Release"]');
    await until(
      async () => (await contents("aside")).includes("#03"),
      "Missing release confirmation",
    );
    await site(
      'const b = document.querySelectorAll("article")[2].querySelector("button"); b.replaceWith(b.cloneNode(true));true',
    );
    await until(
      () => ui('!document.querySelector("aside")'),
      "Replaced target did not invalidate confirmation",
    );
    assert.deepEqual(await site("pageEvents"), []);
    await click('.collection .roster-controls button[aria-label^="Release"]');
    await until(
      async () => (await contents("aside")).includes("#03"),
      "Missing renewed confirmation",
    );
    await click("aside button", "Continue");
    await until(
      () => site("pageEvents.length===1"),
      "No explicit fixture dispatch",
    );
    await wait(180);
    assert.deepEqual(await site("pageEvents"), [[2, "Release Pokémon"]]);
    await site(
      'document.querySelectorAll("article")[2].querySelectorAll("h3").forEach(h=>h.remove());true',
    );
    await until(
      () => ui('!!document.querySelector(".reader-actions")'),
      "Ambiguous collection did not fall back",
    );
    assert.equal(
      await ui(
        'document.querySelectorAll(".reader-actions button:disabled").length',
      ),
      9,
    );

    assert.deepEqual(
      requests,
      [
        "/login/",
        "/inventory/",
        "/pokedex/",
        "/special-battles/",
        "/season-battle-tower/",
        "/battle-search/",
        "/saved-teams/",
        "/messages/",
        "/change-team/",
        "/fossil-lab/",
        "/sidequests/",
        "/your-pokemon/",
      ].map((route) => `GET ${origin}${route}`),
    );
    console.log(
      "PASS offline page labels, targeting, empty state and collection confirmation",
    );
    win.close();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });

setTimeout(() => app.exit(1), 45000).unref();
require("../desktop/main.cjs");
