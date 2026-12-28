// Bruhza UI: tabs sidebar, toolbar and side panes.
const $ = (s) => document.querySelector(s);
const api = window.bruhza;
let S = null;            // latest state from main
let side = null;         // open side pane name, or null
const chat = [];         // AI conversation [{role, content}]
let pwCache = [];
let lastActiveId = null;

const ICON = { close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' };
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SITE_ICON = {
  search: svg('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>'),
  secure: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  open: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16v.1"/>')
};
const CHAT = svg('<path d="M4 5h16v11H10l-4 4v-4H4z"/>'), MAIL = svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>');
const APP_ICON = {
  whatsapp: CHAT, messenger: svg('<path d="M12 4c5 0 9 3.3 9 7.5S17 19 12 19c-1 0-2-.1-3-.4L5 21v-4c-1.3-1.4-2-3.3-2-5.500C3 7.3 7 4 12 4z"/>'),
  telegram: svg('<path d="M21 4L3 11l6 2.500L11.5 20 21 4zM9 13.500L21 4"/>'),
  gmail: MAIL, outlook: MAIL, music: svg('<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>')
};
const SOUND = {
  on: svg('<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6"/>'),
  off: svg('<path d="M4 10v4h4l5 4V6l-5 4z"/><path d="M17 10l4 4M21 10l-4 4"/>')
};
const APP_LABEL = { music: 'Music' };
// At rest the bar shows a short address; the full one appears when you click into it.
const shortUrl = (u) => (u || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/^([^/?#]+)\/$/, '$1');
const PALETTE = ['#D4F20A', '#B79CFF', '#5FE3B0', '#FF9A4D', '#6FB6FF', '#FF7AA8'];

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v; // constant icon markup only
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.assign(n.style, v);
    else n.setAttribute(k, v);
  }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}
const ago = (ts) => {
  if (!ts) return 'never';
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
};

// ---------- layout: tell main where to draw pages and the web panel ----------
function rectOf(node) {
  const r = node.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) };
}
function sendLayout() {
  api.send('layout', { view: rectOf($('#viewport')), panel: $('#webpanel').hidden ? null : rectOf($('#webpanel-slot')) });
}
new ResizeObserver(sendLayout).observe($('#viewport'));
new ResizeObserver(sendLayout).observe($('#webpanel-slot'));
window.addEventListener('resize', sendLayout);

// ---------- render ----------
function render() {
  if (!S) return;
  const a = S.active || {};
  const container = S.containers.find(c => c.id === a.container);

  // Space colours: the active workspace's colour becomes the accent across the whole interface.
  const ws = S.workspaces.find(w => w.id === S.activeWs);
  if (ws && /^#[0-9a-f]{6}$/i.test(ws.color)) {
    const root = document.documentElement.style;
    root.setProperty('--lime', ws.color);
    root.setProperty('--lime-soft', ws.color + '1F');
  }

  // toolbar
  $('#back').disabled = !a.canBack;
  $('#forward').disabled = !a.canForward;
  // Switching tabs (or opening a new one) always shows that tab's address, even mid-edit.
  const editing = document.activeElement === $('#address');
  if (S.activeId !== lastActiveId || !editing) $('#address').value = editing ? a.url || '' : shortUrl(a.url);
  const site = !a.url ? 'search' : a.secure || /^(localhost|127\.0\.0\.1)$/.test(a.host) ? 'secure' : 'open';
  const si = $('#site-icon');
  if (si.dataset.kind !== site) {
    si.dataset.kind = site;
    si.innerHTML = SITE_ICON[site]; // constant icon markup only
    si.title = site === 'secure' ? 'Secure connection' : site === 'open' ? 'Not secure: others on the network can see this page' : '';
  }
  $('#omnibox').classList.toggle('loading', !!a.loading);
  $('#omnibox').classList.toggle('tor', !!a.tor);
  $('#reload').classList.toggle('loading', !!a.loading);
  $('#reload').title = a.loading ? 'Stop' : 'Reload (⌘R)';
  $('#reload').setAttribute('aria-label', a.loading ? 'Stop' : 'Reload');
  lastActiveId = S.activeId;
  const badge = $('#badge');
  badge.hidden = !a.tor && !container;
  if (a.tor) { badge.textContent = 'Tor'; badge.style.cssText = 'color:#0A0A0B;background:var(--tor)'; }
  else if (container) { badge.textContent = container.name; badge.style.cssText = `color:#0A0A0B;background:${container.color}`; }
  const siteOff = !S.shields.enabled || S.shields.siteAllowed;
  $('#shield-count').textContent = siteOff ? 'Off' : (a.blocked || 0);
  $('#shield-btn').classList.toggle('off', siteOff);
  $('#shield-btn').setAttribute('aria-label', `Shields: ${a.blocked || 0} blocked on this page`);
  const vpnOn = !!(S.vpn.enabled && S.vpn.proxy);
  $('#vpn-dot').classList.toggle('on', vpnOn);
  $('#vpn-dot').title = vpnOn ? 'VPN on' : 'VPN off';
  $('#untile').hidden = !S.tiles.length;
  const ext = $('#ext-actions');
  if (a.wcId) ext.setAttribute('tab', String(a.wcId)); else ext.removeAttribute('tab');

  // tiled view outline around the focused tile
  const tile = S.tiles.find(t => t.id === S.activeId);
  const outline = $('#tile-outline');
  outline.hidden = !tile;
  if (tile) Object.assign(outline.style, { left: `${tile.x - 3}px`, top: `${tile.y - 3}px`, width: `${tile.width + 6}px`, height: `${tile.height + 6}px` });

  // save-password prompt
  $('#notice').hidden = !S.notice;
  if (S.notice) {
    const host = S.notice.origin.replace(/^https?:\/\//, '');
    $('#notice-text').textContent = `Save the password${S.notice.username ? ` for ${S.notice.username}` : ''} on ${host}?`;
  }

  // workspaces
  const wl = $('#ws-list'); wl.replaceChildren();
  for (const w of S.workspaces) wl.append(el('button', { class: 'ws' + (w.id === S.activeWs ? ' on' : ''), onclick: () => api.send('ws:switch', w.id) }, el('i', { style: { background: w.color } }), w.name));

  // sidebar apps: messengers, mail, music
  const pl = $('#panel-list'); pl.replaceChildren();
  for (const p of S.panels) pl.append(el('button', { class: 'app-btn' + (S.activePanel === p.id ? ' on' : ''), title: p.name, onclick: () => api.send('panel:toggle', p.id) },
    el('span', { html: APP_ICON[p.id] || CHAT }), el('span', { class: 'name' }, APP_LABEL[p.id] || p.name)));
  const panel = S.panels.find(p => p.id === S.activePanel);
  $('#webpanel').hidden = !panel;
  $('#webpanel-title').textContent = panel ? panel.name : '';

  // tabs: pinned ones as small tiles, the rest as a list
  document.body.classList.toggle('no-tabs', !!S.sidebarHidden);
  const q = $('#tab-search').value.trim().toLowerCase();
  const mine = S.tabs.filter(t => t.ws === S.activeWs);
  const visible = mine.filter(t => !q || t.title.toLowerCase().includes(q) || t.url.toLowerCase().includes(q));
  const tiled = new Set(S.tiles.map(t => t.id));
  const key = JSON.stringify([S.activeId, [...tiled], visible.map(t => [t.id, t.title, t.favicon, t.loading, t.asleep, t.container, t.tor, t.pinned, t.muted, t.audible])]);
  const list = $('#tab-list');
  if (list.dataset.key !== key && !dragId) {
    list.dataset.key = key;
    list.replaceChildren(...visible.filter(t => !t.pinned).map(t => tabRow(t, tiled)));
    $('#pin-list').replaceChildren(...visible.filter(t => t.pinned).map(t => pinTile(t)));
  }
  const busy = S.downloads.some(d => d.state === 'progressing');
  document.querySelectorAll('[data-side=downloads]').forEach(b => b.classList.toggle('busy', busy));
  document.querySelectorAll('[data-side=site]').forEach(b => b.classList.toggle('dot', S.watches.some(w => w.unseen)));
  renderSide();
}

let dragId = null; // tab being dragged; the list is not redrawn meanwhile
function favOf(t) {
  if (t.loading) return el('span', { class: 'spin' });
  if (!t.favicon) return el('span', { class: 'fav' });
  const img = el('img', { class: 'fav', src: t.favicon, alt: '', draggable: 'false' });
  img.addEventListener('error', () => img.replaceWith(el('span', { class: 'fav' })));
  return img;
}
const tabEvents = (t) => ({
  draggable: 'true', 'data-id': t.id,
  onclick: (e) => api.send(e.metaKey || e.shiftKey ? 'tab:tile' : 'tab:activate', t.id),
  oncontextmenu: (e) => { e.preventDefault(); api.send('tab:menu', t.id); },
  onauxclick: (e) => { if (e.button === 1) api.send('tab:close', t.id); },
  ondragstart: (e) => { dragId = t.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.url); e.currentTarget.classList.add('dragging'); document.body.classList.add('drag-tab'); },
  ondragend: () => { dragId = null; clearDrop(); document.body.classList.remove('drag-tab'); $('#tab-list').dataset.key = ''; render(); }
});
function pinTile(t) {
  const c = S.containers.find(x => x.id === t.container);
  const fav = favOf(t);
  const initial = () => el('b', {}, (t.title || '?')[0].toUpperCase());
  const letter = t.favicon || t.loading ? fav : initial();
  if (letter.tagName === 'IMG') letter.addEventListener('error', () => b.querySelector('span.fav')?.replaceWith(initial()));
  const b = el('button', { class: 'pin' + (t.id === S.activeId ? ' active' : '') + (t.asleep && t.id !== S.activeId ? ' asleep' : ''), title: t.title, 'aria-label': `${t.title}, pinned`, ...tabEvents(t) }, letter,
    t.audible || t.muted ? el('i', { class: 'sound', html: t.muted ? SOUND.off : SOUND.on }) : null);
  if (c) b.style.borderColor = c.color;
  return b;
}
function tabRow(t, tiled) {
  const c = S.containers.find(x => x.id === t.container);
  const tag = t.tor ? el('span', { class: 'tag', style: { color: 'var(--tor)' } }, 'Tor')
    : tiled.has(t.id) ? el('span', { class: 'tag', style: { color: 'var(--lime)' } }, 'Tiled') : null;
  const sound = t.audible || t.muted ? el('button', { class: 'sound', 'aria-label': t.muted ? `Unmute ${t.title}` : `Mute ${t.title}`, title: t.muted ? 'Unmute' : 'Mute', html: t.muted ? SOUND.off : SOUND.on,
    onclick: (e) => { e.stopPropagation(); api.send('tab:mute', t.id); } }) : null;
  const row = el('div', {
    class: 'tab' + (t.id === S.activeId ? ' active' : '') + (t.asleep && t.id !== S.activeId ? ' asleep' : ''),
    title: `${t.title}\n${t.url}${c ? `\nContainer: ${c.name}` : ''}${t.asleep ? '\nSleeping' : ''}\n⌘-click to tile with the current tab · right-click for more · drag to reorder`,
    ...tabEvents(t)
  }, favOf(t), el('span', { class: 'title' }, t.title || t.url), sound, tag,
    el('button', { class: 'close', 'aria-label': `Close ${t.title}`, html: ICON.close, onclick: (e) => { e.stopPropagation(); api.send('tab:close', t.id); } }));
  if (c) row.style.borderLeftColor = c.color;
  if (t.tor) row.style.borderLeftColor = 'var(--tor)';
  return row;
}
const clearDrop = () => document.querySelectorAll('.drop').forEach(n => n.classList.remove('drop'));
for (const [sel, pinned] of [['#pin-list', true], ['#tab-list', false]]) {
  const box = $(sel);
  // The tab the dragged one would land in front of, or null for the end.
  const target = (e) => [...box.querySelectorAll('[data-id]')].find(n => {
    const r = n.getBoundingClientRect();
    return pinned ? e.clientY < r.bottom && e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2;
  });
  box.addEventListener('dragover', (e) => { if (!dragId) return; e.preventDefault(); clearDrop(); (target(e) || box).classList.add('drop'); });
  box.addEventListener('drop', (e) => {
    if (!dragId) return;
    e.preventDefault();
    const before = target(e);
    api.send('tab:move', { id: dragId, before: before ? Number(before.dataset.id) : null, pinned });
  });
}

const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(2)} GB`);
function renderDownloads() {
  const act = (d, action, text) => el('button', { class: 'act', onclick: () => api.send('download', { id: d.id, action }) }, text);
  const say = { completed: (d) => size(d.received), cancelled: () => 'Cancelled', interrupted: () => 'Failed',
    paused: (d) => `Paused at ${size(d.received)}`, progressing: (d) => (d.total ? `${size(d.received)} of ${size(d.total)}` : size(d.received)) };
  $('#dl-list').replaceChildren(...(S.downloads.length ? S.downloads.map(d => {
    const live = d.state === 'progressing' || d.state === 'paused';
    const bar = live && d.total ? el('div', { class: 'meter' }, el('i', { style: { width: `${Math.round(d.received / d.total * 100)}%` } })) : null;
    return el('div', { class: 'list-item' },
      el('div', { class: 'main', title: d.name, onclick: () => api.send('download', { id: d.id, action: 'open' }) }, el('div', { class: 't' }, d.name), el('div', { class: 's' }, (say[d.state] || say.interrupted)(d)), bar),
      ...(live ? [act(d, d.state === 'paused' ? 'resume' : 'pause', d.state === 'paused' ? 'Resume' : 'Pause'), act(d, 'cancel', 'Cancel')]
        : d.state === 'completed' ? [act(d, 'open', 'Open'), act(d, 'show', 'Show in Finder')] : [act(d, 'retry', 'Try again'), act(d, 'forget', 'Remove')]));
  }) : [el('p', { class: 'muted small' }, 'Nothing downloaded yet.')]));
  $('#dl-clear').hidden = !S.downloads.length;
}
function renderSite() {
  const host = (S.active?.host || '').replace(/^www\./, ''), b = S.boost;
  $('#site-none').hidden = !!host;
  $('#site-body').hidden = !host;
  $('#boost-host').textContent = `My changes on ${host}`;
  $('#boost-on').setAttribute('aria-checked', !b.off);
  $('#boost-hidden').replaceChildren(...b.hidden.map((h, i) => el('div', { class: 'list-item' }, el('div', { class: 'main' }, el('div', { class: 't', title: h }, `Hidden element ${i + 1}`), el('div', { class: 's' }, h)),
    el('button', { class: 'act', onclick: () => api.send('boost:set', { hidden: b.hidden.filter(x => x !== h) }) }, 'Show again'))));
  if (document.activeElement !== $('#boost-font')) $('#boost-font').value = b.font;
  if (document.activeElement !== $('#boost-size') || $('#boost-size').dataset.host !== host) $('#boost-size').value = b.size;
  $('#boost-size').dataset.host = host;
  $('#boost-size-out').textContent = `${$('#boost-size').value}%`;
  if (document.activeElement !== $('#boost-css')) $('#boost-css').value = b.css;
  $('#watch-add').disabled = !host || S.active.tor;
  $('#watch-check').disabled = S.watchBusy || !S.watches.length;
  $('#watch-check').textContent = S.watchBusy ? 'Checking…' : 'Check now';
  $('#watch-list').replaceChildren(...S.watches.map(w => el('div', { class: 'list-item' + (w.unseen ? ' new' : '') },
    el('div', { class: 'main', title: w.url, onclick: () => api.send('watch:open', w.id) }, el('div', { class: 't' }, w.title || w.url),
      el('div', { class: 's' }, w.error || (w.changed ? `${w.note} · ${ago(w.changed)}` : w.checked ? `${w.now ? w.now + ' · ' : ''}No change, checked ${ago(w.checked)}` : 'First check running…'))),
    el('button', { class: 'act', onclick: () => api.send('watch:remove', w.id) }, 'Stop'))));
}
async function loadHistory() {
  const q = $('#hist-q').value.trim();
  const items = await api.invoke('history:list', q) || [];
  if (q !== $('#hist-q').value.trim()) return; // a newer search is on its way
  const out = []; let day = '';
  for (const h of items) {
    const d = new Date(h.last).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    if (d !== day) { day = d; out.push(el('h4', {}, d === new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }) ? 'Today' : d)); }
    const row = el('div', { class: 'list-item' }, el('div', { class: 'main', title: h.url, onclick: () => api.send('tab:new', h.url) }, el('div', { class: 't' }, h.title || h.url),
      el('div', { class: 's' }, `${new Date(h.last).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${shortUrl(h.url)}`)),
      el('button', { class: 'act', onclick: () => { api.send('history:remove', h.url); row.remove(); } }, 'Remove'));
    out.push(row);
  }
  $('#hist-list').replaceChildren(...(out.length ? out : [el('p', { class: 'muted small' }, q ? 'No matching pages. Press Ask AI to search in your own words.' : 'Pages you visit show up here. Tor tabs never do.')]));
}

function renderSide() {
  $('#side').hidden = !side;
  document.querySelectorAll('[data-side]').forEach(b => b.classList.toggle('on', b.dataset.side === side));
  $('#side-title').textContent = side ? $(`.side-tabs [data-side=${side}]`).title : '';
  $('#ai-btn').classList.toggle('on', side === 'ai');
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === side));
  if (!S) return;
  const a = S.active || {};

  // shields + tor
  $('#sh-page').textContent = a.blocked || 0;
  $('#sh-global').setAttribute('aria-checked', S.shields.enabled);
  $('#sh-host').textContent = a.host ? `Shields on ${a.host}` : 'This site';
  $('#sh-site').closest('.row').hidden = !a.host;
  $('#sh-site').setAttribute('aria-checked', !S.shields.siteAllowed);
  $('#sh-today').textContent = S.shields.today.toLocaleString();
  $('#sh-total').textContent = S.shields.total.toLocaleString();
  $('#sh-status').textContent = S.shields.ready ? "Blocks ads, trackers and annoyances using EasyList, EasyPrivacy and Ghostery's lists."
    : 'Downloading filter lists… (needs internet the first time)';
  $('#tor-help').textContent = !S.tor.installed
    ? 'Tor tabs need Tor installed once. In Terminal: brew install tor'
    : S.tor.progress > 0 && S.tor.progress < 100 ? `Connecting to Tor… ${S.tor.progress}%`
    : 'Tor tabs hide your location by routing through the Tor network. Nothing from them is saved.';

  if (side === 'site') renderSite();
  if (side === 'downloads') renderDownloads();
  $('#hist-reopen').disabled = !S.closedCount;
  $('#arch').hidden = !S.archived.length;
  $('#arch summary').textContent = `Put away by auto-tidy (${S.archived.length})`;
  $('#arch-list').replaceChildren(...S.archived.map((t, i) => el('div', { class: 'list-item' }, el('div', { class: 'main', title: t.url, onclick: () => api.send('archive:open', i) }, el('div', { class: 't' }, t.title || t.url), el('div', { class: 's' }, shortUrl(t.url))))));

  // vpn
  $('#vpn-switch').setAttribute('aria-checked', !!S.vpn.enabled);
  if (document.activeElement !== $('#vpn-proxy')) $('#vpn-proxy').value = S.vpn.proxy || '';

  // feeds
  $('#feed-status').textContent = S.feedStatus || (S.feeds.length ? '' : 'Add a news site or blog to follow its new posts here.');
  const fl = $('#feed-list');
  const fkey = JSON.stringify(S.feedItems.map(i => [i.link, i.read]));
  if (fl.dataset.key !== fkey) {
    fl.dataset.key = fkey;
    fl.replaceChildren(...S.feedItems.map(i => el('div', { class: 'list-item' + (i.read ? ' read' : '') },
      el('div', { class: 'main', onclick: () => api.send('feed:open', i.link) },
        el('div', { class: 't' }, i.title), el('div', { class: 's' }, `${i.feed} · ${ago(i.date)}`)))));
  }
  $('#feed-manage').replaceChildren(...S.feeds.map(f => el('div', { class: 'list-item' },
    el('div', { class: 'main' }, el('div', { class: 't' }, f.title || f.url), el('div', { class: 's' }, f.url)),
    el('button', { class: 'act', onclick: () => api.send('feed:remove', f.url) }, 'Remove'))));

  // passwords count changes → refresh list
  if (side === 'passwords' && $('#pw-list').dataset.count !== String(S.passwordsCount)) loadPasswords();

  // collections
  $('#col-names').replaceChildren(...S.collections.map(c => el('option', { value: c.name })));
  const cl = $('#col-list'); cl.replaceChildren();
  if (!S.collections.length) cl.append(el('p', { class: 'muted small' }, 'Nothing saved yet. Type a name like "Trip to Goa" and save the page you are on.'));
  for (const c of S.collections) {
    const box = el('div', { class: 'col' }, el('h4', {}, `${c.name} · ${c.items.length}`));
    for (const i of c.items) {
      box.append(el('div', { class: 'list-item' },
        el('div', { class: 'main', title: i.url, onclick: () => api.send('tab:new', i.url) }, el('div', { class: 't' }, i.title || i.url)),
        el('button', { class: 'act', onclick: () => api.send('collection:remove', { name: c.name, url: i.url }) }, 'Remove')));
    }
    cl.append(box);
  }

  // sync + devices
  $('#sync-off').hidden = S.sync.enabled;
  $('#sync-on-view').hidden = !S.sync.enabled;
  if (document.activeElement !== $('#sync-server')) $('#sync-server').value = S.sync.server || '';
  if (document.activeElement !== $('#sync-name')) $('#sync-name').value = S.sync.deviceName || '';
  $('#sync-status').textContent = S.sync.busy ? 'Syncing…'
    : S.sync.error ? `Sync problem: ${S.sync.error}` : `Synced ${ago(S.sync.lastSync)} as "${S.sync.deviceName}".`;
  const dv = $('#devices'); dv.replaceChildren();
  if (S.sync.enabled && !S.sync.devices.length) dv.append(el('p', { class: 'muted small' }, 'Turn on sync with the same server and passphrase on your phone to see its tabs here.'));
  for (const d of S.sync.devices) {
    const box = el('div', { class: 'dev' }, el('h4', {}, `${d.name} · ${d.platform === 'android' ? 'Android' : 'Mac'} · ${ago(d.seen)}`));
    for (const t of d.tabs.slice(0, 30)) {
      box.append(el('div', { class: 'list-item' }, el('div', { class: 'main', title: t.url, onclick: () => api.send('tab:new', t.url) },
        el('div', { class: 't' }, t.title || t.url), el('div', { class: 's' }, t.url))));
    }
    dv.append(box);
  }

  // settings
  if (document.activeElement !== $('#set-model')) $('#set-model').value = S.ai.model;
  $('#set-search').value = S.search;
  if (document.activeElement !== $('#set-sleep')) $('#set-sleep').value = S.sleepMinutes;
  $('#set-battery').checked = S.batterySaver;
  if (document.activeElement !== $('#set-tidy')) $('#set-tidy').value = String(S.tidyDays);
  $('#set-touch').checked = S.touchId.on;
  $('#set-touch-row').hidden = !S.touchId.available;
  $('#set-key').placeholder = S.ai.ready ? 'Key saved. Paste a new one to replace it' : 'sk-ant-…';
  const wm = $('#ws-rows'); wm.replaceChildren();
  for (const w of S.workspaces) {
    const dot = el('span', { class: 'dot' }); dot.style.background = w.color;
    wm.append(el('div', { class: 'ws-row' }, dot, w.name,
      S.workspaces.length > 1 ? el('button', { class: 'icon', 'aria-label': `Delete ${w.name}`, html: ICON.close, onclick: () => api.send('ws:remove', w.id) }) : null));
  }
}

async function loadPasswords() {
  pwCache = await api.invoke('pw:list') || [];
  $('#pw-list').dataset.count = String(S?.passwordsCount ?? pwCache.length);
  renderPasswords();
}
function renderPasswords() {
  const q = $('#pw-search').value.trim().toLowerCase();
  const list = $('#pw-list');
  const items = pwCache.filter(p => !q || p.origin.toLowerCase().includes(q) || p.username.toLowerCase().includes(q));
  list.replaceChildren();
  if (!pwCache.length) list.append(el('p', { class: 'muted small' }, 'No saved passwords yet.'));
  for (const p of items) {
    const secret = el('div', { class: 's' }, p.username || '(no username)');
    list.append(el('div', { class: 'list-item' },
      el('div', { class: 'main' }, el('div', { class: 't' }, p.origin.replace(/^https?:\/\//, '')), secret),
      el('button', { class: 'act', onclick: async () => { const pw = await api.invoke('pw:reveal', p.id); if (pw != null) secret.textContent = `${p.username} · ${pw}`; } }, 'Show'),
      el('button', { class: 'act', onclick: async () => { if (await api.invoke('pw:copy', p.id)) $('#pw-status').textContent = 'Copied. The clipboard clears in 1 minute.'; } }, 'Copy'),
      el('button', { class: 'act', onclick: () => api.send('pw:remove', p.id) }, 'Delete')));
  }
}

function openSide(name) {
  side = side === name ? null : name;
  renderSide();
  requestAnimationFrame(sendLayout);
  if (side === 'ai') setTimeout(() => $('#chat-input').focus(), 0);
  if (side === 'collections') setTimeout(() => $('#col-name').focus(), 0);
  if (side === 'passwords') loadPasswords();
  if (side === 'history') { loadHistory(); setTimeout(() => $('#hist-q').focus(), 0); }
}

// ---------- AI chat ----------
function renderChat(pending) {
  const box = $('#chat'); box.replaceChildren();
  if (!chat.length) box.append(el('div', { class: 'msg hint' }, 'Ask Bruhza AI about the page you are reading or the tabs in this workspace.'));
  for (const m of chat) box.append(el('div', { class: 'msg ' + (m.error ? 'err' : m.role === 'user' ? 'user' : 'bot') }, m.content,
    m.undo ? el('button', { class: 'ghost small undo', onclick: async () => { m.undo = false; await api.invoke('ai:undo'); renderChat(false); } }, 'Undo') : null));
  if (pending) box.append(el('div', { class: 'msg bot' }, 'Thinking…'));
  box.scrollTop = box.scrollHeight;
}
async function ask(text) {
  text = text.trim(); if (!text) return;
  chat.push({ role: 'user', content: text });
  renderChat(true);
  const messages = chat.filter(m => !m.error).map(({ role, content }) => ({ role, content }));
  const r = await api.invoke('ai:ask', { messages, usePage: $('#use-page').checked });
  for (const m of chat) if (r?.canUndo) m.undo = false; // only the latest change can be undone
  if (r?.error) chat.push({ role: 'assistant', content: r.error, error: true, undo: r.canUndo });
  else chat.push({ role: 'assistant', content: r?.text || '(no answer)', undo: r?.canUndo });
  renderChat(false);
}

// ---------- events ----------
let submitted = false;
$('#omnibox').addEventListener('submit', (e) => { e.preventDefault(); submitted = true;
  if (pickIndex > 0) api.send('suggest:go', pickIndex); else api.send('navigate', $('#address').value);
  closeSuggest(); $('#address').blur(); });
let justFocused = false;
$('#address').addEventListener('focus', () => { justFocused = true; $('#address').value = S?.active?.url || ''; $('#address').select(); });
$('#address').addEventListener('mouseup', () => {
  const x = $('#address');
  if (justFocused && x.selectionStart === x.selectionEnd) x.select(); // first click selects the whole address
  justFocused = false;
});
$('#address').addEventListener('blur', () => { if (!submitted) $('#address').value = shortUrl(S?.active?.url); submitted = false; setTimeout(closeSuggest, 150); });
// Suggestions: main draws the list above the page; this keeps track of what is picked.
let sugg = [], pickIndex = -1, typed = '', askNo = 0;
async function updateSuggest() {
  typed = $('#address').value;
  const no = ++askNo;
  const got = await api.invoke('suggest', typed) || [];
  if (no !== askNo || document.activeElement !== $('#address')) return;
  sugg = got; pickIndex = sugg.length ? 0 : -1;
  drawSuggest();
}
function drawSuggest() {
  if (!sugg.length) return api.send('suggest:hide');
  api.send('suggest:show', { rect: rectOf($('#omnibox')), index: pickIndex });
}
function moveSuggest(by) { // the list grows upward from the address bar, so Up means the next one
  pickIndex = (pickIndex + by + sugg.length) % sugg.length;
  $('#address').value = pickIndex ? sugg[pickIndex].url : typed;
  drawSuggest();
}
function closeSuggest() { askNo++; sugg = []; pickIndex = -1; api.send('suggest:hide'); }
$('#address').addEventListener('input', updateSuggest);
$('#side-close').onclick = () => openSide(side);
$('#address').addEventListener('keydown', (e) => { if (e.key === 'Escape' && sugg.length) { e.preventDefault(); $('#address').value = typed; closeSuggest(); return; }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { if (sugg.length) { e.preventDefault(); moveSuggest(e.key === 'ArrowUp' ? 1 : -1); } return; }
  if (e.key === 'Escape') { $('#address').value = S?.active?.url || ''; $('#address').blur(); } });
$('#back').onclick = () => api.send('nav', 'back');
$('#forward').onclick = () => api.send('nav', 'forward');
$('#reload').onclick = () => api.send('nav', S?.active?.loading ? 'stop' : 'reload');
$('#new-tab').onclick = () => { $('#address').value = ''; api.send('tab:new'); setTimeout(() => $('#address').focus(), 200); };
$('#new-tab-menu').onclick = () => api.send('newtab:menu');
$('#tab-search').addEventListener('input', render);
$('#ai-btn').onclick = () => openSide('ai');
$('#shield-btn').onclick = () => openSide('shields');
$('#vpn-dot').onclick = () => openSide('vpn');
$('#untile').onclick = () => api.send('tab:untile');
$('#webpanel-close').onclick = () => api.send('panel:toggle', null);
document.querySelectorAll('[data-side]').forEach(b => b.onclick = () => openSide(b.dataset.side));

$('#notice-save').onclick = () => api.send('notice:answer', { id: S.notice.id, action: 'save' });
$('#notice-never').onclick = () => api.send('notice:answer', { id: S.notice.id, action: 'never' });
$('#notice-close').onclick = () => api.send('notice:answer', { id: S.notice.id, action: 'dismiss' });

$('#chat-form').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#chat-input').value; $('#chat-input').value = ''; ask(v); });
$('#chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#chat-form').requestSubmit(); } });
document.querySelectorAll('.chip').forEach(c => c.onclick = () => ask(c.dataset.prompt));

$('#sh-global').onclick = () => api.send('shields:toggle');
$('#sh-site').onclick = () => api.send('shields:site');
$('#tor-new').onclick = () => api.send('tab:new', { tor: true });
$('#vpn-switch').onclick = () => {
  const proxy = $('#vpn-proxy').value.trim();
  if (!S.vpn.enabled && !proxy) { $('#vpn-proxy').focus(); $('#vpn-proxy').placeholder = 'Add your VPN server first'; return; }
  api.send('vpn:set', { enabled: !S.vpn.enabled, proxy });
};
$('#vpn-save').onclick = () => api.send('vpn:set', { enabled: S.vpn.enabled, proxy: $('#vpn-proxy').value.trim() });

$('#feed-form').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#feed-url').value.trim(); if (v) { api.send('feed:add', v); $('#feed-url').value = ''; } });
$('#feed-this').onclick = () => api.send('feed:add', '');
$('#feed-refresh').onclick = () => api.send('feed:refresh');

$('#pw-search').addEventListener('input', renderPasswords);
$('#pw-gen').onclick = async () => { const pw = await api.invoke('pw:generate'); $('#pw-status').textContent = `${pw} (copied)`; };

$('#col-form').addEventListener('submit', (e) => { e.preventDefault(); api.send('collection:add', $('#col-name').value || 'Saved'); $('#col-name').value = ''; });

$('#sync-on').onclick = () => {
  const server = $('#sync-server').value.trim(), passphrase = $('#sync-pass').value;
  if (!server || passphrase.length < 8) { $('#sync-server').focus(); $('#sync-pass').placeholder = 'At least 8 characters'; return; }
  api.send('sync:set', { server, passphrase, deviceName: $('#sync-name').value });
  $('#sync-pass').value = '';
};
$('#sync-folder').onclick = () => {
  const passphrase = $('#sync-pass').value;
  if (passphrase.length < 8) { $('#sync-pass').focus(); $('#sync-pass').placeholder = 'At least 8 characters'; return; }
  api.send('sync:folder', { passphrase, deviceName: $('#sync-name').value });
  $('#sync-pass').value = '';
};
$('#sync-now').onclick = () => api.send('sync:now');
$('#sync-stop').onclick = () => api.send('sync:off');

$('#ws-form').addEventListener('submit', (e) => {
  e.preventDefault(); const name = $('#ws-new').value.trim(); if (!name) return;
  api.send('ws:add', { name, color: PALETTE[S.workspaces.length % PALETTE.length] }); $('#ws-new').value = '';
});
$('#set-save').onclick = () => {
  const s = { model: $('#set-model').value, search: $('#set-search').value, sleepMinutes: Number($('#set-sleep').value), batterySaver: $('#set-battery').checked, tidyDays: Number($('#set-tidy').value), touchId: $('#set-touch').checked };
  if ($('#set-key').value.trim()) s.key = $('#set-key').value.trim();
  api.send('settings', s);
  $('#set-key').value = '';
  $('#set-status').textContent = 'Saved.';
  setTimeout(() => { $('#set-status').textContent = ''; }, 2000);
};
$('#open-store').onclick = () => api.send('open-store');
$('#set-default').onclick = () => { api.send('default-browser'); $('#set-status').textContent = 'macOS will ask you to confirm Bruhza as your default browser.'; };

// find in page
function openFind() {
  $('#findbar').hidden = false;
  $('#find-text').focus(); $('#find-text').select();
  if ($('#find-text').value) api.send('find', $('#find-text').value);
}
function closeFind(tell = true) { $('#findbar').hidden = true; $('#find-count').textContent = ''; if (tell) api.send('find:stop'); }
const findStep = (back) => api.send('find', $('#find-text').value, { next: true, back });
$('#find-text').addEventListener('input', () => { $('#find-count').textContent = ''; api.send('find', $('#find-text').value); });
$('#findbar').addEventListener('submit', (e) => { e.preventDefault(); findStep(false); });
$('#findbar').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closeFind(); }
  if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); findStep(true); }
});
$('#find-prev').onclick = () => findStep(true);
$('#find-next').onclick = () => findStep(false);
$('#find-close').onclick = () => closeFind();
api.on('find:open', openFind);
api.on('find:close', () => closeFind(false));
api.on('find:result', ({ at, of }) => { if ($('#find-text').value) $('#find-count').textContent = of ? `${at} of ${of}` : 'No matches'; });

// history, downloads, site tools
$('#hist-q').addEventListener('input', loadHistory);
$('#hist-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#hist-q').value.trim();
  if (!q) return $('#hist-q').focus();
  openSide('ai');
  ask(`Look in my browsing history: ${q}`);
});
$('#hist-clear').onchange = (e) => { if (e.target.value) api.send('history:clear', e.target.value); e.target.value = ''; };
$('#hist-reopen').onclick = () => api.send('tab:reopen');
api.on('history:changed', () => { if (side === 'history') loadHistory(); });
$('#dl-clear').onclick = () => api.send('download', { action: 'clear' });
api.on('download:start', () => showToast('Download started'));
$('#boost-on').onclick = () => api.send('boost:set', { off: !S.boost.off });
$('#boost-pick').onclick = () => api.send('boost:pick');
$('#boost-font').onchange = (e) => api.send('boost:set', { font: e.target.value });
$('#boost-size').oninput = (e) => { $('#boost-size-out').textContent = `${e.target.value}%`; api.send('boost:set', { size: Number(e.target.value) }); };
$('#boost-css-save').onclick = () => api.send('boost:set', { css: $('#boost-css').value });
$('#boost-reset').onclick = () => { $('#boost-size').value = 100; api.send('boost:set', { hidden: [], font: '', size: 100, css: '', off: false }); };
$('#watch-add').onclick = () => api.send('watch:add');
$('#watch-check').onclick = () => api.send('watch:check');
$('#sidebar-btn').onclick = () => api.send('sidebar:toggle');
let toastTimer;
function showToast(text) {
  $('#toast').textContent = text; $('#toast').hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4000);
}
api.on('toast', showToast);

api.on('state', (s) => { S = s; render(); });
api.on('focus-address', () => { $('#address').focus(); $('#address').select(); });
api.on('side', (name) => { side = null; openSide(name); });
api.on('ai:prefill', (text) => { if (side !== 'ai') openSide('ai'); ask(text); });

renderChat(false);
sendLayout();
