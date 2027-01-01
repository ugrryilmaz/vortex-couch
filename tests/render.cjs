const { app, BrowserWindow } = require("electron");
app.whenReady().then(async () => {
  const w = new BrowserWindow({
    width: 1440,
    height: 810,
    show: false,
    webPreferences: { offscreen: true },
  });
  w.webContents.on("console-message", (_, d) => console.log(d.message));
  w.setContentSize(1440, 810);
  w.show();
  console.log(w.getBounds());
  await w.loadFile(require("path").resolve("dist/index.html"));
  await w.webContents.executeJavaScript("document.fonts.ready.then(()=>true)");
  await new Promise((r) => setTimeout(r, 550));
  console.log(
    await w.webContents.executeJavaScript(
      "document.body.innerText.slice(0,160)+innerWidth+String(innerHeight)",
    ),
  );
  const image = await w.webContents.capturePage();
  require("fs").writeFileSync(
    require("path").resolve("launch.png"),
    image.resize({ width: 950 }).toPNG(),
  );
  app.quit();
});
