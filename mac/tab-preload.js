// Runs in every web tab. Only Bruhza's own pages (bruhza://) get an API; normal websites get nothing.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'bruhza:') {
  contextBridge.exposeInMainWorld('bruhzaPage', {
    data: () => ipcRenderer.invoke('nt:data'),
    go: (text) => ipcRenderer.send('nt:go', text),
    addDial: (d) => ipcRenderer.send('nt:addDial', d),
    removeDial: (i) => ipcRenderer.send('nt:removeDial', i)
  });
}
