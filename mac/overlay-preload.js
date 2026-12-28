// Bridge for the address suggestions list, which floats above the page.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('overlay', {
  on: (fn) => ipcRenderer.on('suggest:list', (_e, d) => fn(d)),
  pick: (i) => ipcRenderer.send('suggest:pick', i)
});
