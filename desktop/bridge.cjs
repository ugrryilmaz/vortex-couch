const { ipcRenderer: ipc, contextBridge } = require("electron");
contextBridge.exposeInMainWorld("couch", {
  artIndex: () => ipc.invoke("art-index"),
  artRead: (key) => ipc.invoke("art-read", key),
  layout: (req) => ipc.send("layout-inline", req),
  paint: (fn) => {
    const handler = (_, msg) => fn(msg);
    ipc.on("paint-inline", handler);
    return () => ipc.removeListener("paint-inline", handler);
  },
  send: (cmd, arg) => ipc.send("shell", cmd, arg),
  listen: (fn) => {
    const listener = (_, v) => fn(v);
    ipc.on("state", listener);
    return () => ipc.removeListener("state", listener);
  },
});
