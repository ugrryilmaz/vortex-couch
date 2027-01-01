// The stream can start with the app minimized or left in desktop mode.
function openFullscreen(win) {
  if (win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  if (!win.isFullScreen()) win.setFullScreen(true);
  if (!win.isVisible()) win.show();
  win.focus();
}

function toggleFullscreen(win) {
  win.setFullScreen(!win.isFullScreen());
}

module.exports = { openFullscreen, toggleFullscreen };
