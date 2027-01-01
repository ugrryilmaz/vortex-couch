// Operate only on the visible site's existing controls. No content or field
// values from these panels cross the preload boundary.
function createMapPanels({ enabled, icon, area, editing }) {
  let focus,
    prompt,
    pending,
    generation = 0,
    graphicsBox;
  const visible = (el) => el?.checkVisibility({ visibilityProperty: true });
  const root = () => document.querySelector("#sidebar.sidetabOpen");
  function current() {
    return [
      ...(root()?.querySelectorAll(
        "#membersTabContent,#pokedexTabContent,#optionsTabContent",
      ) || []),
    ].find(visible);
  }
  function graphics() {
    if (graphicsBox?.isConnected && visible(graphicsBox)) return graphicsBox;
    const title = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].find(
      (el) => el.textContent.trim() === "Graphics Options" && visible(el),
    );
    for (
      let box = title?.parentElement;
      box && box !== document.body;
      box = box.parentElement
    ) {
      const buttons = [...box.querySelectorAll("button")];
      if (
        buttons.length === 2 &&
        buttons.some((el) => el.textContent.trim() === "Cancel") &&
        buttons.some((el) => el.textContent.trim() === "Save")
      ) {
        graphicsBox = box;
        box.setAttribute("data-vc-graphics", "");
        return box;
      }
    }
  }
  function mark(next, scroll = false) {
    if (focus === next) return;
    focus?.removeAttribute("data-vc-focus");
    focus = next;
    if (focus) {
      focus.setAttribute("data-vc-focus", "");
      if (scroll) focus.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
  function controls(box) {
    if (!box) return [];
    if (box === graphicsBox)
      return [...box.querySelectorAll("li,button")].filter(
        (el) =>
          visible(el) &&
          /^(High|Medium|Low|Cancel|Save)$/.test(el.textContent.trim()),
      );
    // Never press form buttons, account reset, profile or trade actions.
    const selector = {
      membersTabContent:
        ".membersTabList > a, :scope > a, :scope > b.pointer.float-left",
      pokedexTabContent:
        ".dexCircle.pointer,.locationDex,:scope > b.pointer.float-left",
      optionsTabContent: "a.settingOn,a.settingOff",
    }[box.id];
    return selector
      ? [...box.querySelectorAll(selector)].filter(
          (el) =>
            visible(el) && !el.closest("form") && !el.matches(":disabled"),
        )
      : [];
  }
  function refresh() {
    if (graphicsBox?.isConnected && visible(graphicsBox)) return;
    const panel = current();
    if (!panel) {
      mark(null);
      return;
    }
    const items = controls(panel);
    if (!items.includes(focus)) mark(items[0]);
  }
  function dismiss() {
    const box = graphics();
    if (box) {
      [...box.querySelectorAll("button")]
        .find((el) => el.textContent.trim() === "Cancel")
        ?.click();
      mark(null);
      return true;
    }
    const panel = current();
    if (!panel) return false;
    const tab = document.getElementById(panel.id.replace(/Content$/, ""));
    if (!tab?.closest("#sidebarTabs")) return false;
    tab.click();
    return true;
  }
  function cancel() {
    generation++;
    prompt?.remove();
    prompt = pending = null;
  }
  function message(text, target) {
    prompt?.remove();
    pending = target;
    prompt = document.createElement(target ? "button" : "div");
    prompt.id = "vc-map-notice";
    prompt.textContent = text;
    if (target)
      prompt.addEventListener("click", (e) => {
        if (e.isTrusted) input("Enter");
      });
    document.body.append(prompt);
    const el = prompt;
    if (!target) setTimeout(() => el.remove(), 4500);
  }
  function watch(target, id) {
    const ready = target === "graphics" ? graphics : area;
    let ticks = 0;
    function check() {
      if (id !== generation || !enabled()) return;
      const result = ready();
      if (result) {
        if (target === "graphics")
          mark(
            controls(result).find((el) => el.textContent.trim() === "Cancel"),
          );
        return;
      }
      if (++ticks < 25) setTimeout(check, 160);
      else
        message("Map still loading? Open Explore and select the card again.");
    }
    setTimeout(check, 160);
  }
  function open(card) {
    cancel();
    if (!card) return;
    const { target, fresh } = card,
      id = generation;
    const canvasIcon = target === "area" || target === "graphics";
    const alreadyOpen = () =>
      target === "graphics"
        ? graphics()
        : target === "area"
          ? area()
          : current()?.id === target + "TabContent" && !area();
    let ticks = 0;
    function start() {
      if (id !== generation) return;
      if (
        !enabled() ||
        !document.querySelector("#sidebarTabs") ||
        !document.querySelector("#mapapp > canvas")
      ) {
        if (++ticks < 65) setTimeout(start, 100);
        else if (enabled())
          message("Map controls unavailable. Press F1 / Options for the menu.");
        return;
      }
      if (alreadyOpen()) return;
      if (graphics()) {
        message("Close Graphics Options first with Cancel or Save.");
        return;
      }
      if (target === "world") {
        dismiss();
        return;
      }
      if (editing()) {
        message("Finish editing before switching panels.");
        return;
      }
      if (canvasIcon) {
        // The site can display its loading canvas before the HUD exists.
        if (fresh) {
          message(
            "When the map appears, press Enter / ✕ for " +
              (target === "area" ? "area Pokémon" : "graphics options"),
            target,
          );
          return;
        }
        if (icon(target)) watch(target, id);
        else
          message(
            "Map icon unavailable. Check the map and select the card again.",
          );
        return;
      }
      const tab = document.getElementById(target + "Tab");
      if (!tab?.closest("#sidebarTabs")) {
        message("Panel unavailable. Press F1 / Options for the menu.");
        return;
      }
      // The site reuses the Pokédex tab for the folded map.
      if (target === "pokedex" && area()) {
        dismiss();
        setTimeout(() => {
          if (id === generation && enabled() && !current() && !editing())
            tab.click();
        }, 350);
      } else tab.click();
    }
    requestAnimationFrame(start);
  }
  function input(key, keyboard = false) {
    if (
      !enabled() ||
      document.activeElement?.closest("input,textarea,select,[contenteditable]")
    )
      return false;
    const dialog = graphics();
    if (!dialog && editing()) return false;
    if (
      keyboard &&
      key === "Enter" &&
      document.activeElement?.matches("a[href],button,[role=button]")
    )
      return false;
    if (pending && !dialog) {
      if (key === "Enter") open({ target: pending });
      else if (key === "Back") cancel();
      return true;
    }
    const box = dialog || current();
    if (!box) return false;
    if (key === "Back") return dismiss();
    const items = controls(box);
    if (!items.length) return false;
    const i = items.indexOf(focus);
    if (key === "Enter") {
      if (i < 0) mark(items[0], true);
      else {
        // Offscreen items and controls behind a tooltip or modal require
        // another explicit confirmation once their target is visible.
        const r = focus.getBoundingClientRect();
        const hit = document.elementFromPoint(
          r.left + r.width / 2,
          r.top + r.height / 2,
        );
        if (!focus.contains(hit))
          focus.scrollIntoView({ block: "center", inline: "nearest" });
        else focus.click();
      }
    } else {
      if (document.activeElement?.matches("a[href],button,[role=button]"))
        document.activeElement.blur();
      const delta = key === "ArrowDown" || key === "ArrowRight" ? 1 : -1;
      mark(items[Math.max(0, Math.min(i + delta, items.length - 1))], true);
    }
    return true;
  }
  const active = () =>
    !!pending ||
    !!root() ||
    !!(graphicsBox?.isConnected && visible(graphicsBox));
  return { open, cancel, input, refresh, current, graphics, active };
}
