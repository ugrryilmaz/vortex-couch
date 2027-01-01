const { test } = require("node:test");
const assert = require("node:assert/strict");
const { openFullscreen, toggleFullscreen } = require("../desktop/window.cjs");

function windowDouble() {
  const events = [];
  return {
    events,
    minimized: false,
    visible: false,
    full: false,
    closed: false,
    isDestroyed() {
      return this.closed;
    },
    isMinimized() {
      return this.minimized;
    },
    isVisible() {
      return this.visible;
    },
    isFullScreen() {
      return this.full;
    },
    restore() {
      this.minimized = false;
      events.push("restore");
    },
    focus() {
      events.push("focus");
    },
    show() {
      this.visible = true;
      events.push("show");
    },
    setFullScreen(on) {
      this.full = on;
      events.push(on ? "enter" : "leave");
    },
  };
}
test("fullscreen is requested before showing a new window", () => {
  const win = windowDouble();
  openFullscreen(win);
  assert.deepEqual(win.events, ["enter", "show", "focus"]);
  toggleFullscreen(win);
  assert.equal(win.full, false);
  toggleFullscreen(win);
  assert.equal(win.full, true);
});
test("a second launch restores a minimized window and overrides desktop mode", () => {
  const win = windowDouble();
  win.visible = true;
  win.minimized = true;
  openFullscreen(win);
  assert.deepEqual(win.events, ["restore", "enter", "focus"]);
  openFullscreen(win);
  assert.deepEqual(win.events, ["restore", "enter", "focus", "focus"]);
  win.closed = true;
  openFullscreen(win);
  assert.equal(win.events.length, 4);
});
