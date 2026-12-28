// Address suggestions. The best match sits at the bottom, right above the address bar.
const ICONS = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>', go: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  tab: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16"/>', history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  saved: '<path d="M6 3h12v18l-6-4-6 4z"/>'
};
window.overlay.on(({ items, index, accent }) => {
  if (/^#[0-9a-f]{6}$/i.test(accent)) document.documentElement.style.setProperty('--lime', accent);
  document.getElementById('list').replaceChildren(...items.map((it, i) => {
    const li = document.createElement('li');
    li.className = i === index ? 'on' : '';
    li.setAttribute('role', 'option');
    li.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[it.kind]}</svg>`; // constant icon markup only
    const add = (c, text) => { const s = document.createElement('span'); s.className = c; s.textContent = text; li.append(s); };
    add('t', it.title); add('u', it.sub || '');
    if (it.kind === 'tab') add('k', 'Switch to tab');
    li.onmousedown = (e) => { e.preventDefault(); window.overlay.pick(i); };
    return li;
  }));
});
