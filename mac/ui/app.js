// Bruhza browser UI: toolbar, sidebar rail, vertical tabs and side panels.
const $ = (s) => document.querySelector(s);
const api = window.bruhza;
let S = null;            // latest state from main
let side = null;         // open side pane name, or null
const chat = [];         // AI conversation [{role, content}]

const ICON = {
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z"/></svg>'
};
const PALETTE = ['#D4F20A', '#B79CFF', '#5FE3B0', '#FF9A4D', '#6FB6FF', '#FF7AA8'];

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v; // only used with constant icon markup
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(n.style, v);
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}

// ---------- layout: tell main where to draw the web page and the web panel ----------
function rectOf(node) {
  const r = node.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) };
}
function sendLayout() {
  const slot = $('#webpanel-slot');
  api.send('layout', { view: rectOf($('#viewport')), panel: $('#webpanel').hidden ? null : rectOf(slot) });
}
new ResizeObserver(sendLayout).observe($('#viewport'));
new ResizeObserver(sendLayout).observe($('#webpanel-slot'));
window.addEventListener('resize', sendLayout);

// ---------- render ----------
function render() {
  if (!S) return;
  const a = S.active || {};
  const ws = S.workspaces.find(w => w.id === S.activeWs) || S.workspaces[0];

  // toolbar
  $('#back').disabled = !a.canBack;
  $('#forward').disabled = !a.canForward;
  $('#reload').setAttribute('aria-label', a.loading ? 'Stop' : 'Reload');
  if (document.activeElement !== $('#address')) $('#address').value = a.url || '';
  $('#lock').classList.toggle('insecure', !a.secure);
  $('#shield-count').textContent = S.shields.enabled ? (a.blocked || 0) : 'Off';
  $('#shield-btn').classList.toggle('off', !S.shields.enabled || S.shields.siteAllowed);
  $('#shield-btn').setAttribute('aria-label', `Shields: ${a.blocked || 0} blocked on this page`);
  const vpnOn = S.vpn.enabled && S.vpn.proxy;
  $('#vpn-pill').textContent = vpnOn ? 'VPN on' : 'VPN off';
  $('#vpn-pill').classList.toggle('on', !!vpnOn);

  // rail: workspaces
  const wl = $('#ws-list'); wl.replaceChildren();
  for (const w of S.workspaces) {
    const b = el('button', { class: 'rail-btn ws' + (w.id === S.activeWs ? ' active' : ''), 'aria-label': `${w.name} workspace`, title: w.name, onclick: () => api.send('ws:switch', w.id) }, w.name[0].toUpperCase());
    b.style.color = w.color;
    wl.append(b);
  }
  // rail: messenger/web panels
  const pl = $('#panel-list'); pl.replaceChildren();
  for (const p of S.panels) {
    pl.append(el('button', { class: 'rail-btn' + (S.activePanel === p.id ? ' active' : ''), 'aria-label': p.name, title: p.name, onclick: () => api.send('panel:toggle', p.id) }, p.name[0]));
  }
  const panel = S.panels.find(p => p.id === S.activePanel);
  const wasHidden = $('#webpanel').hidden;
  $('#webpanel').hidden = !panel;
  $('#webpanel-title').textContent = panel ? panel.name : '';
  if (wasHidden !== $('#webpanel').hidden) requestAnimationFrame(sendLayout);

  // vertical tabs
  $('#ws-name').textContent = ws.name;
  const q = $('#tab-search').value.trim().toLowerCase();
  const mine = S.tabs.filter(t => t.ws === S.activeWs);
  $('#tab-count').textContent = `${mine.length} tab${mine.length === 1 ? '' : 's'}`;
  const visible = mine.filter(t => !q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q));
  const key = JSON.stringify([S.activeId, visible.map(t => [t.id, t.title, t.favicon, t.loading, t.asleep])]);
  const list = $('#tab-list');
  if (list.dataset.key !== key) {
  list.dataset.key = key; list.replaceChildren();
  for (const t of visible) {
    const fav = t.loading ? el('span', { class: 'spin' })
      : t.favicon ? el('img', { class: 'fav', src: t.favicon, alt: '' }) : el('span', { class: 'fav' });
    if (fav.tagName === 'IMG') fav.addEventListener('error', () => fav.replaceWith(el('span', { class: 'fav' })));
    const row = el('div', {
      class: 'tab' + (t.id === S.activeId ? ' active' : '') + (t.asleep ? ' asleep' : ''),
      title: `${t.title}\n${t.url}`,
      onclick: () => api.send('tab:activate', t.id),
      onauxclick: (e) => { if (e.button === 1) api.send('tab:close', t.id); }
    }, fav, el('span', { class: 'title' }, t.title || t.url),
      t.asleep ? el('span', { class: 'zz', title: 'Sleeping', html: ICON.moon }) : null,
      el('button', { class: 'close', 'aria-label': `Close ${t.title}`, html: ICON.close, onclick: (e) => { e.stopPropagation(); api.send('tab:close', t.id); } }));
    list.append(row);
  }
  }

  renderSide();
}

function renderSide() {
  $('#side').hidden = !side;
  document.querySelectorAll('.side-tabs button').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === side));
  if (!S) return;
  const a = S.active || {};

  // shields
  $('#sh-page').textContent = a.blocked || 0;
  $('#sh-global').setAttribute('aria-checked', S.shields.enabled);
  $('#sh-host').textContent = a.host ? `Shields on ${a.host}` : 'This site';
  $('#sh-site').setAttribute('aria-checked', !S.shields.siteAllowed);
  $('#sh-site').closest('.row').hidden = !a.host;
  $('#sh-today').textContent = S.shields.today.toLocaleString();
  $('#sh-total').textContent = S.shields.total.toLocaleString();
  if (!S.shields.ready) $('#sh-status').textContent = 'Downloading filter lists… (needs internet the first time)';
  else $('#sh-status').textContent = "Blocks ads, trackers and annoyances using EasyList, EasyPrivacy and Ghostery's lists.";

  // vpn
  $('#vpn-switch').setAttribute('aria-checked', !!S.vpn.enabled);
  if (document.activeElement !== $('#vpn-proxy')) $('#vpn-proxy').value = S.vpn.proxy || '';

  // collections
  const names = $('#col-names'); names.replaceChildren(...S.collections.map(c => el('option', { value: c.name })));
  const cl = $('#col-list'); cl.replaceChildren();
  if (!S.collections.length) cl.append(el('p', { class: 'muted small' }, 'Nothing saved yet. Type a name like "Trip to Goa" and save the page you are on.'));
  for (const c of S.collections) {
    const box = el('div', { class: 'col' }, el('h4', {}, `${c.name} · ${c.items.length}`));
    for (const i of c.items) {
      box.append(el('div', { class: 'col-item' },
        el('a', { href: '#', title: i.url, onclick: (e) => { e.preventDefault(); api.send('tab:new', i.url); } }, i.title || i.url),
        el('button', { class: 'icon', 'aria-label': `Remove ${i.title}`, html: ICON.close, onclick: () => api.send('collection:remove', { name: c.name, url: i.url }) })));
    }
    cl.append(box);
  }

  // settings
  if (document.activeElement !== $('#set-model')) $('#set-model').value = S.ai.model;
  $('#set-search').value = S.search;
  if (document.activeElement !== $('#set-sleep')) $('#set-sleep').value = S.sleepMinutes;
  $('#set-key').placeholder = S.ai.ready ? 'Key saved. Paste a new one to replace it' : 'sk-ant-…';
  const wm = $('#ws-rows'); wm.replaceChildren();
  for (const w of S.workspaces) {
    const dot = el('span', { class: 'dot' }); dot.style.background = w.color;
    wm.append(el('div', { class: 'ws-row' }, dot, w.name,
      S.workspaces.length > 1 ? el('button', { class: 'icon', 'aria-label': `Delete ${w.name}`, html: ICON.close, onclick: () => api.send('ws:remove', w.id) }) : null));
  }
}

function openSide(name) {
  side = side === name ? null : name;
  api.send('side', side);
  renderSide();
  requestAnimationFrame(sendLayout);
  if (side === 'ai') setTimeout(() => $('#chat-input').focus(), 0);
  if (side === 'collections') setTimeout(() => $('#col-name').focus(), 0);
}

// ---------- AI chat ----------
function renderChat(pending) {
  const box = $('#chat'); box.replaceChildren();
  if (!chat.length) box.append(el('div', { class: 'msg hint' }, 'Ask Bruhza AI about the page you are reading or the tabs in this workspace.'));
  for (const m of chat) box.append(el('div', { class: 'msg ' + (m.error ? 'err' : m.role === 'user' ? 'user' : 'bot') }, m.content));
  if (pending) box.append(el('div', { class: 'msg bot' }, 'Thinking…'));
  box.scrollTop = box.scrollHeight;
}
async function ask(text) {
  text = text.trim(); if (!text) return;
  chat.push({ role: 'user', content: text });
  renderChat(true);
  const messages = chat.filter(m => !m.error).map(({ role, content }) => ({ role, content }));
  const r = await api.invoke('ai:ask', { messages, usePage: $('#use-page').checked });
  if (r?.error) chat.push({ role: 'assistant', content: r.error, error: true });
  else chat.push({ role: 'assistant', content: r?.text || '(no answer)' });
  renderChat(false);
}

// ---------- events ----------
$('#omnibox').addEventListener('submit', (e) => { e.preventDefault(); api.send('navigate', $('#address').value); $('#address').blur(); });
$('#address').addEventListener('focus', () => $('#address').select());
$('#address').addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#address').value = S?.active?.url || ''; $('#address').blur(); } });
$('#back').onclick = () => api.send('nav', 'back');
$('#forward').onclick = () => api.send('nav', 'forward');
$('#reload').onclick = () => api.send('nav', S?.active?.loading ? 'stop' : 'reload');
$('#new-tab').onclick = () => { api.send('tab:new'); setTimeout(() => $('#address').focus(), 50); };
$('#tab-search').addEventListener('input', render);
$('#ai-btn').onclick = () => openSide('ai');
$('#shield-btn').onclick = () => openSide('shields');
$('#vpn-pill').onclick = () => openSide('vpn');
$('#open-collections').onclick = () => openSide('collections');
$('#open-settings').onclick = () => openSide('settings');
$('#ws-add').onclick = () => { if (side !== 'settings') openSide('settings'); setTimeout(() => $('#ws-new')?.focus(), 0); };
$('#webpanel-close').onclick = () => api.send('panel:toggle', null);
document.querySelectorAll('.side-tabs button').forEach(b => b.onclick = () => openSide(b.dataset.side));

$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#chat-input').value; $('#chat-input').value = ''; ask(v); });
$('#chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chat-form').requestSubmit(); } });
document.querySelectorAll('.chip').forEach(c => c.onclick = () => ask(c.dataset.prompt));

$('#sh-global').onclick = () => api.send('shields:toggle');
$('#sh-site').onclick = () => api.send('shields:site');
$('#vpn-switch').onclick = () => {
  const proxy = $('#vpn-proxy').value.trim();
  if (!S.vpn.enabled && !proxy) { $('#vpn-proxy').focus(); $('#vpn-proxy').placeholder = 'Add your VPN server first'; return; }
  api.send('vpn:set', { enabled: !S.vpn.enabled, proxy });
};
$('#vpn-save').onclick = () => api.send('vpn:set', { enabled: S.vpn.enabled, proxy: $('#vpn-proxy').value.trim() });
$('#col-form').addEventListener('submit', (e) => { e.preventDefault(); api.send('collection:add', $('#col-name').value || 'Saved'); $('#col-name').value = ''; });
$('#set-save').onclick = () => {
  const s = { model: $('#set-model').value, search: $('#set-search').value, sleepMinutes: Number($('#set-sleep').value) };
  if ($('#set-key').value.trim()) s.key = $('#set-key').value.trim();
  api.send('settings', s);
  $('#set-key').value = '';
  $('#set-status').textContent = 'Saved.';
  setTimeout(() => { $('#set-status').textContent = ''; }, 2000);
};
$('#ws-form').addEventListener('submit', (e) => {
  e.preventDefault(); const name = $('#ws-new').value.trim(); if (!name) return;
  api.send('ws:add', { name, color: PALETTE[S.workspaces.length % PALETTE.length] }); $('#ws-new').value = '';
});
$('#set-default').onclick = () => { api.send('default-browser'); $('#set-status').textContent = 'macOS will ask you to confirm Bruhza as your default browser.'; };

api.on('state', (s) => { S = s; render(); });
api.on('focus-address', () => { $('#address').focus(); $('#address').select(); });
api.on('side', (name) => { side = null; openSide(name); });
api.on('ai:prefill', (text) => { if (side !== 'ai') openSide('ai'); ask(text); });

renderChat(false);
sendLayout();
