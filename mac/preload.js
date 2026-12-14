// Bridge between the Bruhza UI (toolbar, tabs, side panels) and the main process.
const { contextBridge, ipcRenderer } = require('electron');

const SEND = ['layout', 'tab:new', 'tab:activate', 'tab:close', 'tab:sleep', 'tab:move', 'nav', 'navigate',
  'ws:switch', 'ws:add', 'ws:remove', 'shields:toggle', 'shields:site', 'vpn:set', 'settings',
  'default-browser', 'panel:toggle', 'side', 'collection:add', 'collection:remove'];
const INVOKE = ['ai:ask'];
const LISTEN = ['state', 'focus-address', 'side', 'ai:prefill'];

contextBridge.exposeInMainWorld('bruhza', {
  send: (ch, ...a) => { if (SEND.includes(ch)) ipcRenderer.send(ch, ...a); },
  invoke: (ch, ...a) => INVOKE.includes(ch) ? ipcRenderer.invoke(ch, ...a) : Promise.reject(new Error('blocked')),
  on: (ch, fn) => { if (LISTEN.includes(ch)) ipcRenderer.on(ch, (_e, ...a) => fn(...a)); }
});
