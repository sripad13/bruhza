// Bridge between the Bruhza UI (toolbar, tabs, side panels) and the main process.
const { contextBridge, ipcRenderer } = require('electron');
const { injectBrowserAction } = require('electron-chrome-extensions/browser-action');

// Adds the <browser-action-list> element: toolbar buttons for installed Chrome extensions.
injectBrowserAction();

const SEND = ['layout', 'tab:new', 'tab:activate', 'tab:close', 'tab:tile', 'tab:untile', 'tab:menu', 'newtab:menu', 'nav', 'navigate',
  'ws:switch', 'ws:add', 'ws:remove', 'shields:toggle', 'shields:site', 'vpn:set', 'settings', 'default-browser',
  'open-store', 'panel:toggle', 'collection:add', 'collection:remove', 'notice:answer', 'pw:remove',
  'feed:add', 'feed:remove', 'feed:refresh', 'feed:open', 'sync:set', 'sync:now', 'sync:off', 'sync:folder',
  'tab:move', 'tab:mute', 'tab:reopen', 'sidebar:toggle', 'find', 'find:stop', 'suggest:show', 'suggest:hide', 'suggest:go',
  'history:remove', 'history:clear', 'archive:open', 'download', 'boost:pick', 'boost:set', 'watch:add', 'watch:check', 'watch:open', 'watch:remove'];
const INVOKE = ['ai:ask', 'ai:undo', 'suggest', 'history:list', 'pw:list', 'pw:reveal', 'pw:copy', 'pw:generate'];
const LISTEN = ['state', 'focus-address', 'side', 'ai:prefill', 'find:open', 'find:close', 'find:result', 'toast', 'download:start', 'history:changed'];

contextBridge.exposeInMainWorld('bruhza', {
  send: (ch, ...a) => { if (SEND.includes(ch)) ipcRenderer.send(ch, ...a); },
  invoke: (ch, ...a) => INVOKE.includes(ch) ? ipcRenderer.invoke(ch, ...a) : Promise.reject(new Error('blocked')),
  on: (ch, fn) => { if (LISTEN.includes(ch)) ipcRenderer.on(ch, (_e, ...a) => fn(...a)); }
});
