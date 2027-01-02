const {
  app,
  BaseWindow,
  WebContentsView,
  ipcMain,
  session,
  safeStorage,
} = require("electron");
const path = require("node:path"),
  fs = require("node:fs");
const { openFullscreen, toggleFullscreen } = require("./window.cjs");
const { allowed, destination, isMap, login, logout } = require("./policy.cjs");
const mapCards = new Map([
  ["World map", "world"],
  ["Area Pokémon", "area"],
  ["Your Pokédex", "pokedex"],
  ["Members", "members"],
  ["Account options", "options"],
  ["Graphics options", "graphics"],
]);
const file = (n) => path.join(__dirname, n);
const prefs = {
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webSecurity: true,
};
if (process.platform === "win32" && !app.requestSingleInstanceLock())
  app.quit();
else
  app.whenReady().then(async () => {
    const localTest =
      !app.isPackaged && process.argv.includes("--vc-local-test");
    let compare = false;
    const settingsPath = path.join(app.getPath("userData"), "display.json");
    const account = require("./account.cjs").createAccount(
      app.getPath("userData"),
      process.platform === "win32" ? safeStorage : null,
    );
    await account.init();
    let zoom = 1,
      mode = "native",
      remember = account.ready,
      signingOut = false,
      signedIn = false,
      autoStarted = false,
      signingIn = false,
      loginAt = 0;
    try {
      const saved = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
      if ([1, 1.1, 1.2, 1.3].includes(saved.textSize)) zoom = saved.textSize;
      if (saved.remember === false) remember = false;
      if (saved.mode === "mapped") mode = "mapped";
    } catch {}
    const save = () =>
      fs.writeFileSync(
        settingsPath,
        JSON.stringify({ textSize: zoom, mode, remember }),
      );
    const win = new BaseWindow({
      width: 1440,
      height: 810,
      show: false,
      fullscreen: true,
      minWidth: 960,
      minHeight: 560,
      autoHideMenuBar: true,
      backgroundColor: "#242527",
      title: "Vortex Couch",
    });
    win.removeMenu();
    const panel = new WebContentsView({
      webPreferences: { ...prefs, preload: file("bridge.cjs") },
    });
    panel.setBackgroundColor("#00000000");
    const shell = panel.webContents,
      partition = "persist:vortex",
      ses = session.fromPartition(partition);
    ses.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    ses.setPermissionCheckHandler(() => false);
    ses.on("will-download", (e) => e.preventDefault());
    const game = new WebContentsView({
      webPreferences: {
        ...prefs,
        partition,
        preload: file(
          localTest ? "../dist/remote-local.cjs" : "../dist/remote.cjs",
        ),
        backgroundThrottling: false,
      },
    });
    const web = game.webContents;
    const authCss = ["auth.css", "keyboard.css"]
      .map((n) => fs.readFileSync(file(n), "utf8"))
      .join("\n");
    game.setBackgroundColor("#242527");
    game.setVisible(false);
    win.contentView.addChildView(game);
    win.contentView.addChildView(panel);
    let artStore;
    const localArt = () =>
      (artStore ??= require("./artwork.cjs").openArt(
        path.join(
          app.isPackaged ? path.dirname(process.execPath) : app.getAppPath(),
          "Artwork",
        ),
      ));
    function clearSessionView() {
      diagnostic?.ended();
      signedIn = false;
      artStore = undefined;
      inlineRev = "";
    }
    const fromPanel = (e) =>
      e.sender === shell && e.senderFrame === shell.mainFrame;
    ipcMain.handle("art-index", (e) =>
      fromPanel(e) && signedIn ? localArt().list() : [],
    );
    ipcMain.handle("art-read", (e, key) =>
      fromPanel(e) && signedIn && typeof key === "string"
        ? localArt().read(key)
        : null,
    );
    let deferred = null,
      inlineRev = "",
      inlineSeq = 0;
    ipcMain.on("layout-inline", (e, req) => {
      if (compare) return;
      if (
        !fromPanel(e) ||
        !signedIn ||
        !playing ||
        !committed ||
        view !== "couch" ||
        !surface ||
        req?.id !== (surface.mediaRev ?? surface.rev) ||
        !Array.isArray(req.slots) ||
        req.slots.length > 64
      )
        return;
      inlineSeq = req.seq;
      // On Windows a never-shown WebContentsView may still have a 0×0
      // viewport. Size it behind the opaque panel before measuring slots.
      if (req.slots.length && !game.getVisible()) {
        game.setVisible(true);
        layout();
      }
      web.send("inline", req);
    });
    ipcMain.on("inline-ready", (e, req) => {
      if (compare) return;
      if (
        !trusted(e) ||
        !signedIn ||
        !playing ||
        view !== "couch" ||
        req.id !== (surface?.mediaRev ?? surface?.rev) ||
        req.seq !== inlineSeq ||
        !Array.isArray(req.visible)
      )
        return;
      inlineRev = req.visible.length ? req.id : "";
      game.setVisible(!!inlineRev || battle.waiting);
      if (!battle.sending && win.isFocused() && !shell.isFocused())
        shell.focus();
      shell.send("paint-inline", req);
    });
    let playing = false,
      hasPage = false,
      error = "",
      last = "",
      view = "pending",
      surface = null;
    let mapCard = null,
      authKey,
      epoch = 0,
      committed = false,
      awaiting = "",
      timer,
      authRequested = false,
      refresh;
    const layout = () => {
      const [width, height] = win.getContentSize();
      game.setBounds({ x: 0, y: 0, width, height });
      panel.setBounds({ x: 0, y: 0, width, height });
    };
    layout();
    win.on("resize", layout);
    function localScope() {
      if (
        !playing ||
        !signedIn ||
        !committed ||
        view !== "couch" ||
        authRequested ||
        !surface
      )
        return "";
      if (["team", "attack", "turn", "result"].includes(surface.kind))
        return surface.kind;
      return /^\/pokemart(?:\/|$)/i.test(new URL(web.getURL()).pathname)
        ? "shop"
        : "";
    }
    const diagnostic = localTest
      ? require("../scripts/local-session.cjs").createSession({
          web,
          ses,
          root: process.cwd(),
          trusted,
          read: () => ({
            scope: localScope(),
            map: playing && signedIn && view === "map" && !authRequested,
            surface,
            site: compare,
            signedIn,
          }),
        })
      : null;
    const notify = () => {
      if (!shell.isDestroyed())
        shell.send("state", {
          playing,
          hasPage,
          zoom,
          mode,
          error,
          last,
          view,
          remember,
          canRemember: account.ready,
          saved: account.has,
          signingOut,
          signedIn,
          surface:
            playing && !compare && surface
              ? {
                  ...surface,
                  submitting: battle.waiting,
                  feedback: battle.feedback,
                }
              : null,
          loading: playing && view === "pending",
          fullscreen: win.isFullScreen(),
        });
    };
    const battle = require("./battle-input.cjs").createBattleInput({
      win,
      web,
      panel,
      game,
      shell,
      notify,
      display,
      canUse: () =>
        signedIn && playing && committed && !authRequested && view === "couch",
    });
    ipcMain.on("battle-input", (event, msg) => {
      if (trusted(event) && signedIn && playing && view === "couch")
        battle.handle(msg, surface);
    });
    function display() {
      if (win.isDestroyed()) return;
      if (compare && !localScope()) compare = false;
      diagnostic?.state();
      const remote =
        playing &&
        committed &&
        (compare ||
          view === "auth" ||
          (signedIn && view === "map" && isMap(web.getURL())));
      const wasRemote = !panel.getVisible();
      const inline =
        !compare &&
        signedIn &&
        playing &&
        committed &&
        view === "couch" &&
        surface &&
        inlineRev === (surface.mediaRev ?? surface.rev);
      if (!inline && inlineRev) {
        inlineRev = "";
        if (!web.isDestroyed()) web.send("hide-inline");
      }
      if (!remote) panel.setVisible(true);
      game.setVisible(!!(remote || inline || battle.waiting));
      if (remote) panel.setVisible(false);
      if (remote && !wasRemote) {
        layout();
        web.focus();
        if (!compare) {
          web.send("activate", mode, view === "map" ? mapCard : null);
          mapCard = null;
        }
      }
      if (!remote && wasRemote && !web.isDestroyed()) web.send("pause");
      if (!remote && !battle.sending && win.isFocused() && !shell.isFocused())
        shell.focus();
      notify();
    }
    function home() {
      mapCard = null;
      battle.clear();
      deferred = null;
      if (view === "map" && game.getVisible())
        for (const keyCode of [
          "W",
          "A",
          "S",
          "D",
          "Space",
          "Up",
          "Down",
          "Left",
          "Right",
        ])
          web.sendInputEvent({ type: "keyUp", keyCode });
      playing = false;
      display();
    }
    function fail(msg) {
      clearSessionView();
      if (signingIn) {
        account.cancel();
        signingIn = false;
      }
      clearTimeout(timer);
      clearTimeout(refresh);
      epoch++;
      committed = false;
      hasPage = false;
      surface = null;
      view = "pending";
      error = msg;
      home();
    }
    function pending() {
      battle.clear();
      epoch++;
      committed = false;
      authRequested = false;
      surface = null;
      awaiting = "";
      view = "pending";
      error = "";
      hasPage = true;
      display();
      clearTimeout(timer);
      clearTimeout(refresh);
      timer = setTimeout(() => {
        if (view === "pending")
          fail(
            "No supported screen detected. Open another destination or try again.",
          );
      }, 25000);
    }
    function navigate(name, background = false) {
      const target = mapCards.get(name);
      const url = destination(target ? "Explore" : name);
      if (!url) return;
      const resumeMap =
        signedIn &&
        committed &&
        !authRequested &&
        view === "map" &&
        isMap(web.getURL());
      mapCard = target ? { target, fresh: !resumeMap } : null;
      last = name;
      playing = !background;
      if (resumeMap && (target || name === "Explore")) return display();
      pending();
      web.loadURL(url).catch((e) => {
        if (
          e.code !== "ERR_ABORTED" &&
          !win.isDestroyed() &&
          view === "pending"
        )
          fail("Unable to open Vortex. Check your connection and retry.");
      });
    }
    function present(next, data = null) {
      battle.update(surface, data);
      clearTimeout(timer);
      clearTimeout(refresh);
      view = next;
      surface = data;
      hasPage = true;
      awaiting = "";
      error = "";
      display();
    }
    function trusted(e) {
      return (
        !signingOut &&
        committed &&
        e.sender === web &&
        e.senderFrame === web.mainFrame &&
        allowed(web.getURL())
      );
    }
    web.setZoomFactor(1);
    web.on("did-start-navigation", (e) => {
      if (
        signingOut ||
        !e.isMainFrame ||
        e.isSameDocument ||
        e.url === "about:blank"
      )
        return;
      if (!isMap(e.url)) mapCard = null;
      if (login(e.url) || logout(e.url)) clearSessionView();
      if (logout(e.url)) {
        signingIn = false;
        try {
          account.clear();
        } catch {
          remember = false;
          save();
        }
      }
      pending();
    });
    web.on("did-navigate", (_, url) => {
      if (signingOut || url === "about:blank") return;
      if (!allowed(url)) return fail("Blocked a destination outside Vortex.");
      committed = true;
      web.setZoomFactor(1);
      if (playing && isMap(url)) {
        game.setVisible(true);
        layout();
      }
    });
    win.on("focus", () => {
      if (panel.getVisible()) shell.focus();
      else web.focus();
    });
    web.on("did-finish-load", () => {
      if (!battle.sending && panel.getVisible() && win.isFocused())
        shell.focus();
    });
    web.on("focus", () => {
      if (!battle.sending && panel.getVisible() && win.isFocused())
        shell.focus();
    });
    web.on("dom-ready", () => {
      if (!committed) return;
      web.send("inspect");
      if (view === "pending") {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (view === "pending" && !authRequested)
            present("couch", {
              rev: "unsupported",
              kind: "page",
              title: "Screen unavailable",
              actions: [],
              lines: [
                "We couldn’t identify this screen. Press F1 for the menu or refresh the controls below.",
              ],
            });
        }, 8500);
      }
    });
    web.on("did-navigate-in-page", (_e, url, main) => {
      if (!main || !committed) return;
      if (view === "map" && !isMap(url)) {
        pending();
        committed = true;
      }
      web.send("inspect");
    });
    for (const event of ["will-navigate", "will-redirect"])
      web.on(event, (e, url) => {
        if (e.isMainFrame !== false && !allowed(url)) {
          e.preventDefault();
          if (view === "pending") fail("External windows are unavailable.");
        }
      });
    shell.on("will-navigate", (e) => e.preventDefault());
    for (const wc of [shell, web])
      wc.setWindowOpenHandler(() => {
        if (wc === web) diagnostic?.denied();
        return { action: "deny" };
      });
    web.on("render-process-gone", () =>
      fail("Connection closed. Open a destination to reconnect."),
    );
    web.on("did-fail-load", (_e, code, _desc, _url, main) => {
      if (!signingOut && main && code !== -3)
        fail("Vortex could not load. Check your connection and retry.");
    });
    // Gate credential operations to the narrowly defined sign-in document.
    const mayRemember = (e) =>
      trusted(e) && remember && authRequested && login(web.getURL());
    ipcMain.handle("signin-load", async (e) => {
      if (!mayRemember(e)) return null;
      const id = epoch;
      try {
        const data = await account.once();
        if (!mayRemember(e) || id !== epoch) return null;
        if (data) {
          signingIn = true;
          loginAt = Date.now();
        }
        return { enabled: true, account: data };
      } catch {
        error = "Saved sign-in could not be opened. Sign in again.";
        notify();
        return { enabled: true, account: null };
      }
    });
    ipcMain.on("signin-save", (e, data) => {
      if (
        !mayRemember(e) ||
        !playing ||
        view !== "auth" ||
        !game.getVisible() ||
        !win.isFocused()
      )
        return;
      signingIn = account.stage(data);
      loginAt = Date.now();
    });
    ipcMain.on("signed-in", async (e) => {
      if (!trusted(e) || authRequested || logout(web.getURL())) return;
      signedIn = true;
      const requested = deferred;
      deferred = null;
      const redirect =
        signingIn &&
        Date.now() - loginAt < 60000 &&
        playing &&
        last !== "Sign in" &&
        last !== "Dashboard" &&
        new URL(web.getURL()).pathname === "/dashboard/";
      const id = epoch;
      signingIn = false;
      if (Date.now() - loginAt > 60000) account.cancel();
      if (remember) {
        try {
          await account.confirm();
        } catch {
          error = "Could not store sign-in on this device.";
        }
      }
      if (id === epoch && requested && playing) navigate(requested);
      else if (id === epoch && redirect && playing) navigate(last);
      else notify();
    });
    async function signOut() {
      if (signingOut) return;
      signingOut = true;
      deferred = null;
      clearSessionView();
      signingIn = false;
      playing = false;
      hasPage = false;
      surface = null;
      authRequested = false;
      view = "pending";
      committed = false;
      error = "";
      last = "";
      epoch++;
      clearTimeout(timer);
      clearTimeout(refresh);
      display();
      let failed = false;
      try {
        account.clear();
      } catch {
        failed = true;
        remember = false;
        save();
      }
      try {
        web.stop();
        await web.loadURL("about:blank");
        web.navigationHistory.clear();
      } catch {
        failed = true;
      }
      try {
        await ses.clearData();
        await ses.clearAuthCache();
      } catch {
        failed = true;
      }
      signingOut = false;
      error = failed
        ? "Could not clear all sign-in data. Close the app and try Sign out again."
        : "Signed out on this PC.";
      notify();
    }
    ipcMain.on("auth", async (e, active) => {
      if (!trusted(e)) return;
      authRequested = !!active;
      if (!active) {
        if (view === "auth") {
          pending();
          committed = true;
          if (authKey) await web.removeInsertedCSS(authKey).catch(() => {});
          authKey = null;
          web.send("inspect");
        }
        return;
      }
      clearSessionView();
      if (signingIn) {
        account.cancel();
        signingIn = false;
      }
      if (game.getVisible()) {
        view = "pending";
        display();
      }
      const generation = epoch;
      try {
        authKey = await web.insertCSS(authCss, { cssOrigin: "user" });
        if (generation === epoch && authRequested && trusted(e))
          present("auth");
        else if (generation === epoch && !authRequested) {
          await web.removeInsertedCSS(authKey).catch(() => {});
          web.send("inspect");
        }
      } catch {
        if (generation === epoch)
          fail("Sign-in could not open safely. Try again.");
      }
    });
    ipcMain.on("network-lost", (e) => {
      if (!trusted(e)) return;
      fail("Offline. Reconnect and open a destination to continue.");
      web.stop();
      web.loadURL("about:blank").catch(() => {});
    });
    ipcMain.on("map-ready", (e, ready) => {
      if (!trusted(e) || !signedIn || !isMap(web.getURL()) || authRequested)
        return;
      if (ready) present("map");
      else if (view === "map") {
        pending();
        committed = true;
        web.send("inspect");
      }
    });
    ipcMain.on("surface", (e, data) => {
      if (
        !trusted(e) ||
        authRequested ||
        !data ||
        !["team", "attack", "turn", "result", "page"].includes(data.kind) ||
        !Array.isArray(data.lines) ||
        !Array.isArray(data.actions) ||
        typeof data.rev !== "string"
      )
        return;
      if (isMap(web.getURL()) && data.kind === "page") return;
      if (!signedIn) {
        present("couch", {
          rev: "no-session",
          kind: "page",
          title: "Sign in required",
          actions: [],
          lines: ["Open System → Sign in to connect to Vortex."],
        });
        return;
      }
      present("couch", data);
    });
    const fullscreen = () => toggleFullscreen(win);
    for (const ev of ["enter-full-screen", "leave-full-screen"])
      win.on(ev, () => {
        layout();
        notify();
      });
    for (const wc of [shell, web])
      wc.on("before-input-event", (e, k) => {
        if (
          wc === web &&
          battle.attacking &&
          (k.key === "Enter" || k.key === " ")
        ) {
          e.preventDefault();
          return;
        }
        if (k.type !== "keyDown" || k.isAutoRepeat) return;
        if (
          k.key === "F8" &&
          diagnostic &&
          localScope() &&
          !battle.waiting &&
          !awaiting
        ) {
          e.preventDefault();
          compare = !compare;
          // A slot request can be in flight before its first inline-ready.
          if (compare) {
            inlineRev = "";
            web.send("hide-inline");
          }
          diagnostic.changed();
          display();
          if (!compare) web.send("inspect");
          return;
        }
        if (k.key === "F11" || (k.key === "Enter" && k.alt)) {
          e.preventDefault();
          fullscreen();
        }
        if (
          wc === web &&
          (k.key === "F1" || (k.key === "Escape" && view !== "auth"))
        ) {
          e.preventDefault();
          home();
        }
      });
    ipcMain.on("shell", (e, cmd, arg) => {
      if (e.sender !== shell || e.senderFrame !== shell.mainFrame) return;
      if (cmd === "fullscreen") return fullscreen();
      if (cmd === "ready") {
        if (!autoStarted && account.has && remember && !hasPage) {
          autoStarted = true;
          navigate("Dashboard", true);
        } else notify();
        return;
      }
      if (signingOut) return;
      if (cmd === "signout" && !playing) return signOut();
      if (cmd === "remember" && !playing && account.ready) {
        remember = !remember;
        save();
        if (!remember) {
          try {
            account.clear();
          } catch {
            error = "Failed to remove saved sign-in.";
          }
          web.send("signin-off");
        }
        return notify();
      }
      if (cmd === "home") return home();
      if (compare) return;
      if (diagnostic && cmd === "perform" && surface)
        diagnostic.selected(
          surface.actions.find((a) => a.id === arg?.id),
          surface.rev !== arg?.rev,
        );
      if (cmd === "inspect" && playing && view === "couch") {
        if (!battle.waiting) battle.clear();
        return web.send("inspect");
      }
      if (
        cmd === "perform" &&
        !battle.waiting &&
        signedIn &&
        playing &&
        view === "couch" &&
        committed &&
        surface &&
        !surface.busy &&
        arg &&
        surface.rev === arg.rev &&
        awaiting !== arg.rev
      ) {
        const action = surface.actions.find((a) => a.id === arg.id);
        if (!action || action.disabled) return;
        if (
          arg.value !== undefined &&
          (typeof arg.value !== "string" ||
            arg.value.length > 4096 ||
            !["text", "select"].includes(action.type))
        )
          return;
        if (battle.enabled(surface, action)) {
          if (!win.isFocused() || !panel.getVisible()) return;
          const contact = arg.contact;
          if (
            contact !== undefined &&
            (!contact ||
              ![contact.x, contact.y].every(
                (n) => Number.isFinite(n) && n >= 0 && n < 1,
              ))
          )
            return;
          const command = battle.begin(surface, action);
          diagnostic?.forwarded(command.keyboard ? "keyboard" : "pointer");
          web.send("perform", {
            rev: arg.rev,
            id: action.id,
            contact,
            ...command,
          });
          return;
        }
        battle.clear();
        diagnostic?.forwarded("dom");
        awaiting = arg.rev;
        web.send("perform", { rev: arg.rev, id: action.id, value: arg.value });
        clearTimeout(refresh);
        refresh = setTimeout(() => {
          if (awaiting === arg.rev && committed) {
            awaiting = "";
            web.send("inspect");
          }
        }, 1800);
        return;
      }
      if (playing) return;
      if (cmd === "open" && typeof arg === "string") {
        if (signingIn) {
          account.cancel();
          signingIn = false;
        }
        deferred =
          !signedIn &&
          arg !== "Sign in" &&
          (destination(arg) || mapCards.has(arg))
            ? arg
            : null;
        return navigate(deferred ? "Sign in" : arg);
      }
      if (cmd === "resume" && hasPage) {
        playing = true;
        return display();
      }
      if (cmd === "quit") return win.close();
      if (cmd === "zoom") {
        zoom = zoom >= 1.3 ? 1 : Math.round(zoom * 10 + 1) / 10;
        save();
      }
      if (cmd === "mode") {
        mode = mode === "native" ? "mapped" : "native";
        save();
      }
      notify();
    });
    ipcMain.on("pad", (e, cmd, keyCode) => {
      if (
        !trusted(e) ||
        !playing ||
        panel.getVisible() ||
        !game.getVisible() ||
        !win.isFocused()
      )
        return;
      if (cmd === "home") return home();
      if (compare) return;
      if (cmd === "fullscreen") return fullscreen();
      if (cmd === "area" || cmd === "area-hover") {
        const { scale, top, icon } = keyCode || {};
        if (
          view !== "map" ||
          !signedIn ||
          !isMap(web.getURL()) ||
          !web.isFocused() ||
          !["area", "graphics"].includes(icon) ||
          !Number.isFinite(top) ||
          Math.abs(top - 68) > 6 ||
          !Number.isFinite(scale) ||
          scale < 0.95 ||
          scale > 3
        )
          return;
        const { width, height } = game.getBounds();
        const x = Math.round(width - 12 * scale),
          y = Math.round(top + (icon === "graphics" ? 59 : 83) * scale);
        if (
          width < 960 ||
          height <= y ||
          width !== keyCode.width ||
          height !== keyCode.height
        )
          return;
        if (cmd === "area-hover") {
          web.sendInputEvent({ type: "mouseMove", x, y });
          return;
        }
        const point = { x, y, button: "left", clickCount: 1 };
        web.sendInputEvent({ type: "mouseDown", ...point });
        // Keep the press visible to the native map's frame-based input.
        setTimeout(() => {
          if (
            !web.isDestroyed() &&
            committed &&
            web.mainFrame === e.senderFrame
          )
            web.sendInputEvent({ type: "mouseUp", ...point });
        }, 95);
        return;
      }
      if (view === "auth" && cmd === "submit") {
        for (const type of ["keyDown", "char", "keyUp"])
          web.sendInputEvent({
            type,
            keyCode: type === "char" ? "\r" : "Enter",
          });
        return;
      }
      if (
        view === "map" &&
        ["up", "down"].includes(cmd) &&
        ["W", "A", "S", "D", "Space"].includes(keyCode)
      )
        web.sendInputEvent({
          type: cmd === "down" ? "keyDown" : "keyUp",
          keyCode,
        });
    });
    const launch = () => {
      openFullscreen(win);
      if (!win.isDestroyed()) {
        layout();
        if (panel.getVisible()) shell.focus();
        else web.focus();
        notify();
      }
    };
    shell.once("did-finish-load", launch);
    app.on("second-instance", launch);
    win.on("closed", () => {
      battle.clear();
      app.off("second-instance", launch);
      clearTimeout(timer);
      clearTimeout(refresh);
      if (!web.isDestroyed()) web.close();
      if (!shell.isDestroyed()) shell.close();
    });
    shell.loadFile(file("../dist/index.html"));
  });
app.on("window-all-closed", () => app.quit());
