// Exercise native map controls with local HTML and a disposable Electron profile.
const { app, BaseWindow, session } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "vc-explore-")));

const names = [
  "Fluffin",
  "Mossit",
  "Plumkin",
  "Squibbit",
  "Cloudot",
  "Thistlet",
  "Whisplet",
  "Pipfin",
  "Droppit",
  "Pebblin",
  "Cindot",
  "Glowkit",
  "Woolfin",
  "Breezle",
  "Stormit",
  "Moonpip",
  "Sparklet",
  "Sunbun",
];
const circle = (color) =>
  `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Ccircle cx='20' cy='20' r='16' fill='${color}'/%3E%3C/svg%3E`;
const group = (title, members, color) => `
  <h4 class="heading-maroon">${title} Spawns</h4>
  <div class="content-container no-border-rad text-center margin-bottom-5">
    ${members
      .map(
        (name) => `<img class="pointer hvr-float" width="40" height="40"
      src="${circle(color)}" title="${name}" alt="${name}">`,
      )
      .join("")}
  </div>`;

const map = `<!doctype html><meta charset="utf-8"><style>
  body{margin:0;overflow:hidden;background:#34534a;font:16px sans-serif}
  #mapapp{position:absolute;inset:68.667px 0 auto}
  canvas{width:100vw;height:100vh}
  #userLink{position:absolute;right:12px;bottom:12px;color:white}
  #sidebar{position:fixed;top:0;width:465px;height:100vh;background:white}
  .sidetabClose{left:-465px}
  .sidetabOpen{left:0}
  #sidebarContent{height:100vh;overflow:auto}
  #pokedexTabContent{background:#e0e0e0}
  #sidebarTabs{position:absolute;right:12px;top:12px}
  #minimapContainer{position:relative;width:445px;height:307px}
  #yourPosition{position:absolute;top:50%;left:50%}
</style>
<div id="userLink">Offline map test</div>
<div id="mapapp"><canvas></canvas></div>
<div id="quality" hidden>
  <h3>Graphics Options</h3><ul><li>High</li><li>Medium</li><li>Low</li></ul>
  <button id="cancelQuality">Cancel</button><button id="saveQuality">Save</button>
</div>
<div id="sidebar" class="sidetabClose">
  <div id="sidebarContainer"><div id="sidebarContent">
    <div id="membersTabContent" class="tabContent" hidden>
      <h3>Leaderboards</h3>
      <a href="#">Global Top Trainers</a><br>
      <a href="#">Local Top Trainers</a>
    </div>
    <div id="optionsTabContent" class="tabContent" hidden>
      <h3>Account options</h3>
      <form id="changePass" method="post" action="/settings/">
        <label>New password <input type="password" autocomplete="new-password"></label>
        <button type="submit">Save changes</button>
      </form>
    </div>
    <div id="pokedexTabContent" class="tabContent" hidden></div>
  </div></div>
  <div id="sidebarTabs">
    <a id="membersTab" class="deselected" href="#">Members</a>
    <a id="optionsTab" class="deselected" href="#">Options</a>
    <a id="pokedexTab" class="deselected" href="#">Pokédex</a>
  </div>
</div>
<template>
  <h3>Mossy Glade</h3>
  <div class="content-container"><div id="minimapContainer">
    <img id="minimap" width="445" height="307" src="${circle("seagreen")}">
    <img id="yourPosition" width="12" height="12" src="${circle("red")}">
  </div></div>
  ${group("Common", names.slice(0, 14), "skyblue")}
  ${group("Rare", names.slice(14), "gold")}
  <button class="locationDex">View Location Dex</button>
</template>
<script>
  const canvas = document.querySelector("canvas");
  function resizeMap() {
    canvas.width = Math.min(1920,innerWidth);
    canvas.height = Math.round(innerHeight*canvas.width/innerWidth);
  }
  resizeMap();
  addEventListener("resize", resizeMap);
  window.clicks = [];
  document.addEventListener("click", event => {
    clicks.push(event.target === canvas
      ? [innerWidth - event.clientX, event.clientY]
      : event.target.id || event.target.tagName);
  }, true);
  window.selections = [];
  cancelQuality.onclick=()=>{quality.hidden=true};
  saveQuality.onclick=()=>{selections.push("Save")};
  window.submissions = 0;
  for (const link of membersTabContent.querySelectorAll("a")) {
    link.onclick = event => {
      event.preventDefault();
      selections.push(link.textContent);
    };
  }
  optionsTabContent.querySelector("form").onsubmit = event => {
    event.preventDefault();
    window.submissions++;
  };
  const tabs = sidebarTabs.querySelectorAll("a");
  function showTab(active) {
    sidebar.className = active ? "sidetabOpen" : "sidetabClose";
    for (const tab of tabs) {
      tab.className = tab === active ? "selected" : "deselected";
      document.getElementById(tab.id + "Content").hidden = tab !== active;
    }
    sidebarContent.scrollTop = 0;
  }
  for (const tab of tabs) {
    tab.onclick = event => {
      event.preventDefault();
      if (tab.classList.contains("selected")) return showTab(null);
      if (tab === pokedexTab) pokedexTabContent.innerHTML = "<h3>Your Pokédex</h3>";
      showTab(tab);
    };
  }
  let hoverAt,pressAt;
  canvas.onmousemove=()=>{hoverAt=performance.now()};
  canvas.onmousedown=()=>{pressAt=performance.now()};
  canvas.onclick = e => {
    if(!hoverAt || !pressAt || pressAt-hoverAt<20 || performance.now()-pressAt<30)return;
    const scale=innerWidth/canvas.width;
    if(Math.abs(innerWidth-e.clientX-12*scale)<2 && Math.abs(e.clientY-68.667-59*scale)<2) {
      quality.hidden=false;
      return;
    }
    const target = {1920:[12,152],2560:[16,179],3840:[24,235]}[innerWidth];
    if (target && (Math.abs(innerWidth-e.clientX-target[0])>2 || Math.abs(e.clientY-target[1])>2)) return;
    showTab(pokedexTab);
    if (!pokedexTabContent.querySelector("#minimap")) setTimeout(() => {
      pokedexTabContent.replaceChildren(document.querySelector("template").content.cloneNode(true));
      window.originals = [...pokedexTabContent.querySelectorAll("img")];
    }, 120);
  };
</script>`;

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
    const origin = "https://www.pokemon-vortex.com";
    const requests = [];
    session
      .fromPartition("persist:vortex")
      .protocol.handle("https", (request) => {
        const url = new URL(request.url);
        if (url.pathname === "/favicon.ico")
          return new Response(null, { status: 404 });
        requests.push(url.pathname);
        if (
          url.origin !== origin ||
          request.method !== "GET" ||
          !["/login/", "/map/live"].includes(url.pathname)
        )
          return new Response(null, { status: 404 });
        return new Response(
          url.pathname === "/map/live"
            ? map
            : '<div id="userLink">Offline</div><h2>Dashboard</h2>',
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
    const ui = (code) => panel.webContents.executeJavaScript(code);
    const site = (code) => web.executeJavaScript(code);
    const isolated = (code) =>
      web.executeJavaScriptInIsolatedWorld(999, [{ code }]);
    await until(() => ui('!!document.querySelector(".hero")'), "No couch menu");
    if (process.env.VC_WIDTH) {
      const width = Number(process.env.VC_WIDTH);
      assert.ok([1920, 2560, 3840].includes(width), "Unexpected VC_WIDTH");
      const height = (width * 9) / 16;
      const [w, h] = win.getContentSize();
      if (w !== width || h !== height) {
        win.setFullScreen(false);
        await until(() => !win.isFullScreen(), "Could not leave fullscreen");
        await wait(550);
        win.setContentSize(width, height);
      }
      await until(
        () => ui(`innerWidth === ${width} && innerHeight === ${height}`),
        "Wrong shell viewport",
      );
    }
    win.focus();
    await ui('window.couch.send("open","Explore");true');
    await until(
      () =>
        game.getVisible() &&
        !panel.getVisible() &&
        web.isFocused() &&
        web.getURL() === origin + "/map/live",
      "No focused native map",
    );
    const [width, height] = await site("[innerWidth,innerHeight]");
    if (process.env.VC_WIDTH) {
      assert.equal(width, Number(process.env.VC_WIDTH));
      assert.equal(height, (width * 9) / 16);
    }
    const key = (keyCode) => {
      web.sendInputEvent({ type: "keyDown", keyCode });
      web.sendInputEvent({ type: "keyUp", keyCode });
    };
    const isOpen = () => site('sidebar.classList.contains("sidetabOpen")');
    const isClosed = () => site('sidebar.classList.contains("sidetabClose")');
    await wait(300);
    assert.ok(await isClosed());
    assert.deepEqual(await site("clicks"), []);
    await site(
      'const blocker=document.body.appendChild(document.createElement("div"));blocker.style.cssText="position:fixed;right:0;top:0;width:60px;height:300px";true',
    );
    key("M");
    await wait(250);
    assert.deepEqual(await site("clicks"), [], "No click through an overlay");
    await site("blocker.remove();true");
    key("M");
    await until(isOpen, "M did not open the map sidebar");
    await until(
      () => site('pokedexTabContent.innerText.includes("Fluffin")'),
      "No visible spawn names after asynchronous load",
    );
    const labels = await site("pokedexTabContent.innerText");
    assert.equal(
      await site("getComputedStyle(pokedexTabContent).backgroundColor"),
      "rgb(34, 35, 37)",
    );
    for (const name of names)
      assert.ok(labels.includes(name), `Missing name ${name}`);
    assert.ok(
      await site(
        "originals.length === 20 && originals.every(img => pokedexTabContent.contains(img))",
      ),
      "Original images must remain on the map",
    );
    const minSize = width >= 3840 ? 120 : 65;
    const sizes = await site(
      "originals.slice(2).map(img => { const r = img.getBoundingClientRect(); return Math.min(r.width,r.height) })",
    );
    assert.ok(
      Math.min(...sizes) >= minSize,
      `Spawn sizes ${sizes} below ${minSize}px`,
    );
    if (process.env.VC_CAPTURE) {
      await wait(300);
      fs.mkdirSync(process.env.VC_CAPTURE, { recursive: true });
      fs.writeFileSync(
        path.join(process.env.VC_CAPTURE, `vc-explore-${width}x${height}.png`),
        (await web.capturePage()).resize({ width: 1200 }).toPNG(),
      );
    }
    await site('document.querySelector(".vc-area-keys button").focus();true');
    key("M");
    await until(isClosed, "M did not close the sidebar");
    assert.ok(
      await site(
        '!document.querySelector(".vc-area-keys") && document.activeElement===document.body',
      ),
    );
    const first = await site("clicks[0]");
    const scale = Math.max(1, width / 1920);
    assert.deepEqual(
      first,
      [Math.round(12 * scale), Math.round(68.667 + 83 * scale)],
      "Map click missed the icon",
    );
    assert.deepEqual(await site("clicks"), [first, "pokedexTab"]);

    await isolated(`window.keys=[];window.padReads=0; navigator.getGamepads=()=>{
      window.padReads++;
      return [{mapping:"standard",axes:[0,0,0,0],
        buttons:Array.from({length:18},(_,i)=>({pressed:keys.includes(i)}))}];
    };true`);
    const tap = async (index, hold = 240) => {
      // A blurred window deliberately ignores controller input. Establish a
      // neutral frame after a focus change before pressing a simulated key.
      if (!win.isFocused()) win.focus();
      await until(
        () => web.isFocused() && site("document.hasFocus()"),
        "Map not focused before controller input",
      );
      const before = await isolated("padReads");
      await until(
        () => isolated(`padReads > ${before + 1}`),
        "Map did not poll the controller",
      );
      await isolated(`keys=[${index}];true`);
      await wait(hold);
      await isolated("keys=[];true");
      await wait(200);
      assert.ok(
        await site("document.hasFocus()"),
        "Map lost focus during controller input",
      );
    };
    await wait(220);
    await tap(11, 700);
    await until(isOpen, "R3 did not reopen the sidebar");
    assert.deepEqual(await site("clicks"), [first, "pokedexTab", first]);
    await site("pokedexTabContent.hidden=true;true");
    await until(
      () => site('!sidebar.hasAttribute("data-vc-area")'),
      "Hidden tab retained area layout",
    );
    await site("pokedexTabContent.hidden=false;true");
    await until(
      () => site('sidebar.hasAttribute("data-vc-area")'),
      "Reopening didn't restore area layout",
    );
    await site(`const common = pokedexTabContent.querySelector("h4").nextElementSibling;
    for (let i=0;i<12;i++) common.after(common.cloneNode(true)); true`);
    const scroll = () => site("sidebarContent.scrollTop");
    const start = await scroll();
    await tap(5);
    await until(async () => (await scroll()) > start, "R1 did not scroll down");
    await tap(4);
    await until(async () => (await scroll()) === start, "L1 did not scroll up");
    key("PageDown");
    await until(
      async () => (await scroll()) > start,
      "PageDown did not scroll down",
    );
    await wait(550);
    const page = await scroll();
    key("PageUp");
    await until(
      async () => (await scroll()) < page,
      "PageUp did not scroll up",
    );
    await tap(11);
    await until(isClosed, "R3 did not close the sidebar");
    await site(
      `const field = document.body.appendChild(document.createElement("input"));
      field.style.position = "fixed"; field.style.top = "0"; field.focus();
      field.onkeydown = e => window.editKey = e.key; true`,
    );
    assert.equal(await site("document.activeElement.tagName"), "INPUT");
    key("M");
    await wait(300);
    assert.match(await site("window.editKey"), /^m$/i);
    assert.ok(await isClosed(), "M opened the sidebar while editing");
    assert.deepEqual(await site("clicks"), [
      first,
      "pokedexTab",
      first,
      "pokedexTab",
    ]);
    await site("field.remove();true");

    const menu = async (previous) => {
      key("F1");
      await until(
        () =>
          panel.getVisible() &&
          panel.webContents.isFocused() &&
          ui('!!document.querySelector("nav button")'),
        "F1 did not return focus to the menu",
      );
      if (previous) {
        assert.deepEqual(
          await ui(`[document.querySelector('nav button[aria-current="true"]')?.innerText,
            document.querySelector(".card.selected h2")?.innerText]`),
          ["Explore", previous],
          "F1 lost the Explore tab or selected card",
        );
      }
    };
    const openCard = async (name, tab, heading) => {
      await ui(`[...document.querySelectorAll(".card h2")]
        .find(el => el.innerText === ${JSON.stringify(name)}).closest("button").click();true`);
      await until(
        () =>
          game.getVisible() &&
          !panel.getVisible() &&
          web.isFocused() &&
          site(`sidebar.matches(".sidetabOpen") &&
            document.querySelector("#${tab}TabContent")?.checkVisibility() &&
            document.querySelector("#${tab}TabContent h3")?.innerText === ${JSON.stringify(heading)}`),
        `${name} did not open the native sidebar`,
      );
      assert.equal(web.getURL(), origin + "/map/live");
    };
    await menu();
    await ui(`[...document.querySelectorAll("nav button")]
      .find(el => el.innerText === "Explore").click();true`);
    await until(
      () =>
        ui(`document.querySelector('nav button[aria-current="true"]')?.innerText === "Explore" &&
        [...document.querySelectorAll(".card h2")].some(el => el.innerText === "Members")`),
      "No Explore menu",
    );
    assert.deepEqual(
      await ui(`[...document.querySelectorAll("nav, nav button, section, .card, .card h2, .card p")]
        .filter(el => {
          const r = el.getBoundingClientRect();
          return !r.width || !r.height || r.left < 0 || r.top < 0 ||
            r.right > innerWidth || r.bottom > innerHeight ||
            el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        }).map(el => [el.tagName,el.innerText,el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight])`),
      [],
      `Explore menu overflow at ${width}x${height}`,
    );
    if (process.env.VC_CAPTURE) {
      await wait(400);
      fs.writeFileSync(
        path.join(process.env.VC_CAPTURE, `vc-menu-${width}x${height}.png`),
        (await panel.webContents.capturePage()).resize({ width: 1200 }).toPNG(),
      );
    }

    await openCard("Members", "members", "Leaderboards");
    await site(`const modal=document.createElement("div");modal.setAttribute("aria-modal","true");
       modal.style="position:fixed;inset:0";document.body.append(modal);true`);
    key("Enter");
    await tap(0);
    await site("modal.remove();true");
    await site(`membersTabContent.style.paddingTop="125vh";true`);
    key("Enter");
    await wait(120);
    await site(
      `membersTabContent.style.paddingTop="";sidebarContent.scrollTop=0;true`,
    );
    assert.deepEqual(
      await site("selections"),
      [],
      "Opening Members or confirming behind a modal chose a link",
    );
    key("Down");
    await wait(100);
    assert.deepEqual(await site("selections"), [], "Moving focus chose a link");
    key("Enter");
    await until(
      () => site("selections.length"),
      "Enter did not select a leaderboard",
    );
    await menu("Members");
    await openCard("Your Pokédex", "pokedex", "Your Pokédex");
    assert.ok(await site('!sidebar.hasAttribute("data-vc-area")'));
    await menu("Your Pokédex");
    await openCard("Area Pokémon", "pokedex", "Mossy Glade");
    await until(
      () => site('sidebar.hasAttribute("data-vc-area")'),
      "Area card did not restore the location list",
    );
    key("M");
    await until(isClosed, "M did not close the area opened from Explore");
    await menu("Area Pokémon");
    await openCard("Account options", "options", "Account options");
    await wait(300);
    assert.ok(
      await site(`!document.documentElement.matches(".vc-auth") &&
        optionsTabContent.querySelector("input[type=password]").checkVisibility()`),
      "Account settings were mistaken for sign-in",
    );
    await menu("Account options");
    await ui(`[...document.querySelectorAll(".card h2")]
      .find(el=>el.innerText==="World map").closest("button").click();true`);
    await until(isClosed, "Returning to world map left the sidebar open");
    await menu("World map");
    await wait(950);
    await ui(`[...document.querySelectorAll(".card h2")]
      .find(el=>el.innerText==="Graphics options").closest("button").click();true`);
    await until(
      () =>
        site('!quality.hidden && cancelQuality.hasAttribute("data-vc-focus")'),
      "Graphics did not open with Cancel selected",
    );
    await site("sidebarContent.append(document.createElement('hr'));true");
    await wait(100);
    assert.ok(await site('cancelQuality.hasAttribute("data-vc-focus")'));
    await tap(1);
    await until(() => site("quality.hidden"), "Circle did not cancel graphics");
    await menu("Graphics options");
    assert.deepEqual(await site("selections"), ["Local Top Trainers"]);
    assert.equal(
      await site("submissions"),
      0,
      "Account options submitted a form",
    );
    assert.deepEqual(requests, ["/login/", "/map/live"]);
    console.log(
      `PASS offline Explore ${width}x${height}, menu, native sidebar, labels, keyboard and gamepad`,
    );
    win.close();
  })
  .catch((error) => {
    console.error(error);
    app.exit(1);
  });

setTimeout(() => app.exit(1), 35000).unref();
require("../desktop/main.cjs");
