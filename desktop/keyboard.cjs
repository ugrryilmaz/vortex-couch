// This panel edits only the focused native control. No duplicate text buffer.
(() => {
  if (
    window !== window.top ||
    !["https://www.pokemon-vortex.com", "https://pokemon-vortex.com"].includes(
      location.origin,
    )
  )
    return;

  let panel, rows, row, col, shift, symbols, turkish;
  const root = () => document.documentElement;
  function field() {
    const input = document.activeElement;
    if (
      root()?.matches(".vc-auth:not(.vc-unavailable)") &&
      input instanceof HTMLInputElement &&
      input.form?.matches(".vc-form") &&
      !input.matches(":disabled,:read-only") &&
      ((input.matches(".vc-username") &&
        ["text", "email"].includes(input.type)) ||
        (input.matches(".vc-password") && input.type === "password"))
    )
      return input;
  }
  function close() {
    observer.disconnect();
    panel?.remove();
    panel = rows = undefined;
    root()?.classList.remove("vc-osk");
  }
  const observer = new MutationObserver(() => {
    if (panel && (!panel.isConnected || !field())) close();
  });

  function write(input, char) {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const erase = char === "";
    // Email inputs have no selection API. Let Chromium enforce any length
    // limit for insertions, including when replacing a selection.
    if (start === null || end === null || (!erase && input.maxLength >= 0)) {
      document.execCommand(erase ? "delete" : "insertText", false, char);
      return;
    }
    if (erase && end === 0) return;
    input.setRangeText(
      char,
      erase && start === end ? start - 1 : start,
      end,
      "end",
    );
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: erase ? "deleteContentBackward" : "insertText",
      }),
    );
  }

  const applyKey = new WeakMap();
  const current = () => rows[row][col];
  function move(y, x) {
    current().removeAttribute("aria-current");
    row = (y + rows.length) % rows.length;
    col = (x + rows[row].length) % rows[row].length;
    current().setAttribute("aria-current", "true");
  }
  function vertical(dy) {
    const to = (row + dy + rows.length) % rows.length;
    const center = (key) => key.offsetLeft + key.offsetWidth / 2;
    const x = center(current());
    const distance = (key) => Math.abs(center(key) - x);
    const closest = rows[to].reduce((a, b) =>
      distance(a) <= distance(b) ? a : b,
    );
    move(to, rows[to].indexOf(closest));
  }

  function render() {
    const input = field();
    if (!input) return close();
    const header = document.createElement("div");
    header.className = "vc-keys-header";
    const label = document.createElement("span");
    label.textContent = input.type === "password" ? "Password" : "Username";
    const help = document.createElement("span");
    help.textContent =
      "✕  Type     □  Erase     △  Shift     L1  Symbols     R1  Next     ○  Close";
    header.append(label, help);
    panel.replaceChildren(header);

    const alphabet = turkish
      ? ["1234567890", "qwertyuıopğü", "asdfghjklşi", "zxcvbnmöç"]
      : ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm.@"];
    const layout = symbols
      ? ["!@#$%^&*()", "-_=+[]{}\\|", ";:'\",.<>/", "?~`€£¥₺"]
      : alphabet.map((chars) =>
          shift ? chars.toLocaleUpperCase(turkish ? "tr" : "en") : chars,
        );
    const band = () => {
      const line = document.createElement("div");
      line.className = "vc-keys-row";
      panel.append(line);
      return line;
    };
    const key = (line, text, cmd, pressed) => {
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.className = "vc-key";
      button.textContent = text;
      if (cmd) button.dataset.cmd = cmd;
      if (pressed !== undefined)
        button.setAttribute("aria-pressed", String(pressed));
      const y = panel.childElementCount - 2,
        x = line.childElementCount;
      button.addEventListener("click", () => {
        if (!button.isConnected || !panel) return;
        move(y, x);
        control("cross");
      });
      // Use the original layout character, never page-provided button text.
      applyKey.set(button, () => {
        const input = field();
        if (!input || !panel || !button.isConnected) return;
        if (cmd) control(cmd);
        else write(input, text);
      });
      line.append(button);
    };
    for (const [i, chars] of layout.entries()) {
      const line = band();
      if (i === 3) key(line, "Shift", "shift", shift);
      for (const c of chars) key(line, c);
      if (i === 2) key(line, "⌫", "erase");
    }
    const bottom = band();
    key(bottom, symbols ? "ABC" : "#+=", "symbols", symbols);
    key(bottom, turkish ? "EN" : "TR", "language");
    key(bottom, "Space", "space");
    if (input.type !== "password") key(bottom, "Next", "next");
    key(bottom, "Done", "done");

    rows = Array.from(panel.children)
      .slice(1)
      .map((line) => Array.from(line.children));
    col = Math.min(col, rows[row].length - 1);
    current().setAttribute("aria-current", "true");
  }

  function open() {
    row = 1;
    col = 0;
    shift = symbols = turkish = false;
    panel = document.createElement("div");
    panel.className = "vc-keyboard";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "On-screen keyboard");
    panel.addEventListener("mousedown", (event) => event.preventDefault());
    root().classList.add("vc-osk");
    root().append(panel);
    render();
    observer.observe(root(), {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "disabled", "readonly", "type"],
    });
  }

  function control(cmd) {
    const input = field();
    if (!input) {
      if (panel) close();
      return;
    }
    if (!panel) {
      if (cmd === "cross") open();
      return;
    }
    switch (cmd) {
      case "back":
        return close();
      case "left":
        return move(row, col - 1);
      case "right":
        return move(row, col + 1);
      case "down":
        return vertical(1);
      case "up":
        return vertical(-1);
      case "cross":
        return applyKey.get(current())?.();
      case "space":
        return write(input, " ");
      case "erase":
        return write(input, "");
      case "shift":
        shift = !shift;
        symbols = false;
        break;
      case "symbols":
        symbols = !symbols;
        break;
      case "language":
        turkish = !turkish;
        symbols = false;
        break;
      case "next": {
        if (input.type !== "password") {
          input.form
            .querySelector(".vc-password")
            ?.focus({ preventScroll: true });
          return;
        }
      }
      // Done only moves focus. Submission requires a separate user action.
      case "done":
        close();
        input.form.querySelector(".vc-submit")?.focus({ preventScroll: true });
        return;
      default:
        return;
    }
    render();
  }

  window.addEventListener("focusin", () => {
    if (panel) render();
  });
  window.addEventListener("vc-control", (event) => control(event.detail));
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.isComposing || event.ctrlKey || event.altKey || event.metaKey)
        return;
      if (!panel && (event.key !== "F2" || !field())) return;
      const cmd =
        event.key === "F2"
          ? panel
            ? "back"
            : "cross"
          : {
              ArrowUp: "up",
              ArrowDown: "down",
              ArrowLeft: "left",
              ArrowRight: "right",
              Enter: "cross",
              Escape: "back",
              Backspace: "erase",
              Tab: "next",
            }[event.key];
      if (!cmd) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat || event.key.startsWith("Arrow") || cmd === "erase")
        control(cmd);
    },
    true,
  );
})();
