// Runs in the isolated map preload. The site owns the canvas, sidebar,
// minimap and Pokémon images. We only label and style its current list.
function createAreaControls({ enabled, send }) {
  let sidebar,
    observer,
    hint,
    timer,
    sheet,
    press = 0,
    pendingUntil = 0;
  const editing = () =>
    document.activeElement?.closest(
      "input,textarea,select,[contenteditable]",
    ) ||
    [
      ...document.querySelectorAll(
        'dialog[open], [aria-modal="true"]:not([aria-hidden="true"]), input[type=password]:not(#sidebar #optionsTabContent #changePass input)',
      ),
    ].some((el) => el.checkVisibility({ visibilityProperty: true }));
  const area = () =>
    sidebar?.matches(".sidetabOpen") &&
    sidebar
      .querySelector("#pokedexTabContent:has(#minimap)")
      ?.checkVisibility({ visibilityProperty: true });
  const panels = createMapPanels({ enabled, icon, area, editing });
  function describe() {
    panels.refresh();
    if (panels.current()) hint?.remove();
    const content = sidebar.querySelector("#pokedexTabContent");
    const open = !!area();
    sidebar.toggleAttribute("data-vc-area", open);
    if (!open) {
      content?.querySelector(".vc-area-keys")?.remove();
      return;
    }
    hint?.remove();
    for (const title of content.querySelectorAll(":scope > h4")) {
      const group = title.nextElementSibling;
      if (
        !/spawns?\b/i.test(title.textContent) ||
        !group?.matches(".content-container")
      )
        continue;
      const icons = group.querySelectorAll(":scope > img");
      for (const img of icons) {
        const name = (img.alt || img.title || "").trim();
        if (!name || name.length > 70) continue;
        const tile = document.createElement("span");
        tile.className = "vc-spawn";
        const label = document.createElement("span");
        label.textContent = name;
        img.before(tile);
        tile.append(img, label);
      }
      if (icons.length) group.setAttribute("data-vc-spawns", "");
    }
    if (!content.querySelector(".vc-area-keys")) {
      pendingUntil = 0;
      const bar = document.createElement("div");
      bar.className = "vc-area-keys";
      bar.textContent = "PgUp / PgDn  ·  L1 / R1    Scroll";
      const close = document.createElement("button");
      close.type = "button";
      close.textContent = "M / R3    Close";
      close.addEventListener("click", (e) => {
        if (e.isTrusted) toggle();
      });
      bar.append(close);
      content.prepend(bar);
      sidebar.querySelector("#sidebarContent")?.scrollTo(0, 0);
    }
  }
  function sync() {
    if (!enabled()) return;
    const next = document.getElementById("sidebar");
    if (
      !next ||
      next === sidebar ||
      !document.querySelector("#mapapp > canvas")
    )
      return;
    observer?.disconnect();
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(areaCss);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    }
    sidebar = next;
    observer = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.type === "childList" ||
            r.target.matches(
              "#sidebar,#sidebarContainer,#sidebarContent,#pokedexTabContent,#membersTabContent,#optionsTabContent",
            ),
        )
      )
        describe();
    });
    observer.observe(sidebar, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "style"],
    });
    describe();
    hint?.remove();
    clearTimeout(timer);
    hint = document.createElement("button");
    hint.type = "button";
    hint.id = "vc-area-hint";
    hint.textContent = "M / R3    Area Pokémon";
    hint.addEventListener("click", (e) => {
      if (e.isTrusted) toggle();
    });
    document.body.append(hint);
    timer = setTimeout(() => hint.remove(), 6500);
  }
  function toggle() {
    if (
      !enabled() ||
      editing() ||
      !sidebar?.isConnected ||
      performance.now() < pendingUntil
    )
      return;
    panels.cancel();
    hint?.remove();
    if (area()) {
      const tab = sidebar.querySelector("#pokedexTab");
      if (!tab) return false;
      if (document.activeElement?.closest(".vc-area-keys"))
        document.activeElement.blur();
      tab.click();
      pendingUntil = performance.now() + 180;
      return true;
    }
    return icon("area");
  }
  function icon(target) {
    if (
      !enabled() ||
      editing() ||
      panels.graphics() ||
      performance.now() < pendingUntil
    )
      return false;
    hint?.remove();
    // The gear and folded map are drawn on the canvas.
    const canvas = document.querySelector("#mapapp > canvas");
    if (!canvas?.width || !canvas.height) return;
    const rect = canvas.getBoundingClientRect();
    const scale = rect.width / canvas.width;
    if (
      Math.abs(rect.height / canvas.height - scale) > 0.02 ||
      Math.abs(rect.right - innerWidth) > 2 ||
      // The live canvas starts under the site header. Refuse clicks
      // before it settles or if the site changes the layout.
      Math.abs(rect.top - 68) > 6 ||
      Math.abs(rect.height - innerHeight) > 3 ||
      scale < 0.95 ||
      scale > 3 ||
      innerWidth < 960
    )
      return;
    const x = Math.round(innerWidth - 12 * scale),
      y = Math.round(rect.top + (target === "graphics" ? 59 : 83) * scale);
    if (document.elementFromPoint(x, y) !== canvas) return;
    const width = innerWidth,
      height = innerHeight;
    pendingUntil = performance.now() + 900;
    const token = ++press;
    const placement = { scale, top: rect.top, width, height, icon: target };
    send("area-hover", placement);
    // The game processes hover and press on successive frames. Recheck
    // the unobstructed target before a single press. Never retry.
    setTimeout(() => {
      if (
        !enabled() ||
        editing() ||
        token !== press ||
        panels.graphics() ||
        (target === "area" && area()) ||
        width !== innerWidth ||
        height !== innerHeight ||
        !canvas.isConnected ||
        Math.abs(canvas.getBoundingClientRect().top - rect.top) > 1 ||
        document.elementFromPoint(x, y) !== canvas ||
        Math.abs(canvas.width * scale - rect.width) > 1
      )
        return;
      send("area", placement);
    }, 75);
    return true;
  }
  function scroll(direction) {
    if (!enabled() || editing() || !panels.current()) return false;
    const box = sidebar.querySelector("#sidebarContent");
    if (!box) return false;
    box.scrollBy({
      top: direction * box.clientHeight * 0.72,
      behavior: "instant",
    });
    return true;
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (
        !e.isTrusted ||
        e.isComposing ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        !enabled()
      )
        return;
      if (e.key.toLowerCase() === "m") {
        if (e.repeat || !toggle()) return;
      } else if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"].includes(
          e.key,
        )
      ) {
        if (e.repeat && e.key === "Enter" && panels.active())
          e.preventDefault();
        else if (!panels.input(e.key, true)) return;
      } else if (!(
        ["PageUp", "PageDown"].includes(e.key) &&
        scroll(e.key === "PageUp" ? -1 : 1)
      ))
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  return {
    sync,
    toggle,
    scroll,
    open: panels.open,
    panelActive: panels.active,
    input: panels.input,
    pause() {
      press++;
      panels.cancel();
    },
  };
}
