const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pw', {
  call: (name, arg) => ipcRenderer.invoke('pw', name, arg),
  onState: fn => ipcRenderer.on('state', (_e, s) => fn(s)),
});
