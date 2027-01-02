// One explicit command authorizes one press on the matching live document.
// The page supplies its own hit-tested point, never a screen coordinate from the UI.
function createBattleInput({
  web,
  win,
  game,
  shell,
  panel,
  notify,
  display,
  canUse,
}) {
  let serial = 0,
    pending = null,
    alternative = null,
    feedback = "",
    focusTimer,
    responseTimer,
    sending = false;
  const enabled = (surface, action) =>
    ["team", "attack", "turn"].includes(surface.kind) &&
    action.type === "button" &&
    /^(continue|attack|use (?:an? )?item|start (?:the )?battle|fight)\b/i.test(
      action.label,
    );
  function release() {
    clearTimeout(focusTimer);
    if (!sending) return;
    sending = false;
    if (
      !win.isDestroyed() &&
      !shell.isDestroyed() &&
      panel.getVisible() &&
      win.isFocused()
    )
      shell.focus();
  }
  function clear() {
    clearTimeout(responseTimer);
    pending = null;
    alternative = null;
    feedback = "";
    release();
  }
  function finish(message, retry = null) {
    clear();
    alternative = retry;
    feedback = message;
    display();
  }
  function begin(surface, action) {
    const attack = surface.kind === "attack" && /^attack\b/i.test(action.label);
    const keyboard =
      !attack &&
      alternative?.rev === surface.rev &&
      alternative.id === action.id;
    clear();
    const job = (pending = {
      ticket: ++serial,
      id: action.id,
      rev: surface.rev,
      kind: surface.kind,
      attack,
      phase: "locating",
      keyboard,
    });
    // A hidden WebContentsView can report a 0 x 0 viewport. Lay out the page
    // behind the opaque React panel before asking for the button position.
    sending = true;
    game.setVisible(true);
    web.focus();
    focusTimer = setTimeout(release, 1200);
    feedback = keyboard
      ? "Confirming with Enter…"
      : surface.kind === "team"
        ? "Starting battle…"
        : "Waiting for Vortex…";
    notify();
    responseTimer = setTimeout(() => {
      if (pending !== job) return;
      if (job.cancelled && job.phase === "click") {
        finish(
          "Vortex cancelled the click. Check the turn before confirming again.",
        );
      } else if (job.kind === "team" && job.canUseKeyboard && !keyboard) {
        finish("No change. Select Continue again to try keyboard input.", {
          rev: job.rev,
          id: job.id,
        });
      } else if (job.phase === "locating" || job.phase === "pressing") {
        finish("Button unavailable. Refresh controls and try again.");
      } else {
        finish(
          job.kind === "team"
            ? "Still on team selection. Refresh controls or choose again."
            : "No screen change. Check the battle before trying again.",
        );
      }
      if (!web.isDestroyed()) web.send("inspect");
    }, 3500);
    return { ticket: job.ticket, keyboard };
  }
  function handle(msg, surface) {
    const job = pending;
    if (
      !job ||
      !msg ||
      msg.ticket !== job.ticket ||
      msg.rev !== job.rev ||
      msg.id !== job.id
    )
      return;
    if (msg.type === "stale")
      return finish(
        "Controls changed. Check your selection and confirm again.",
      );
    if (msg.type === "blocked")
      return finish("Button covered or unavailable. Refresh controls.");
    if (msg.type === "invalid")
      return finish("Check your selection. The form needs a valid choice.");
    if (msg.type === "click" || msg.type === "submit") {
      if (job.phase === "locating") return;
      job.phase = msg.type;
      // These signals are from capture listeners. Let the page's own click
      // and submit handlers finish before moving focus back to Couch.
      return;
    }
    if (
      msg.type === "settled" &&
      (job.phase === "click" || job.phase === "submit")
    ) {
      job.cancelled = msg.cancelled === true;
      release();
      return;
    }
    const hover = msg.type === "hover" && job.attack;
    if ((!hover && msg.type !== "point") || job.phase !== "locating") return;
    const { x, y } = msg;
    const [width, height] = win.getContentSize();
    if (
      !canUse() ||
      !win.isFocused() ||
      !panel.getVisible() ||
      surface?.rev !== job.rev ||
      surface.busy ||
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      y < 0 ||
      x >= width ||
      y >= height
    ) {
      return finish(
        "Controls changed. Check your selection and confirm again.",
      );
    }
    if (!sending || !web.isFocused())
      return finish("Window focus changed. Confirm again.");
    if (hover) {
      if (job.hover) return;
      job.hover = { x, y };
      web.sendInputEvent({ type: "mouseMove", x, y });
      web.send("battle-hovered", job.ticket);
      return;
    }
    if (job.attack && (job.hover?.x !== x || job.hover?.y !== y))
      return finish("Attack moved. Check your selection and confirm again.");
    job.phase = "pressing";
    job.canUseKeyboard = msg.canUseKeyboard === true;
    if (job.keyboard) {
      if (!job.canUseKeyboard)
        return finish("Button unavailable. Refresh controls.");
      for (const type of ["keyDown", "char", "keyUp"]) {
        web.sendInputEvent({ type, keyCode: type === "char" ? "\r" : "Enter" });
      }
      return;
    }
    const point = { x, y, button: "left", clickCount: 1 };
    if (!job.hover) web.sendInputEvent({ type: "mouseMove", x, y });
    web.sendInputEvent({ type: "mouseDown", ...point });
    web.sendInputEvent({ type: "mouseUp", ...point });
  }
  function update(previous, next) {
    if (
      !next ||
      previous?.kind !== next.kind ||
      !["team", "attack", "turn"].includes(next.kind)
    ) {
      clear();
    } else if (alternative && next.rev !== alternative.rev) {
      clear();
    } else if (
      pending &&
      ((next.alert && next.alert !== previous.alert) ||
        next.player !== previous.player ||
        next.enemy !== previous.enemy ||
        (next.kind !== "team" &&
          next.lines.join("\n") !== previous.lines.join("\n")))
    ) {
      clear();
    }
  }
  return {
    begin,
    clear,
    enabled,
    handle,
    update,
    get waiting() {
      return !!pending;
    },
    get sending() {
      return sending;
    },
    get attacking() {
      return !!pending?.attack;
    },
    get feedback() {
      return feedback;
    },
  };
}
module.exports = { createBattleInput };
