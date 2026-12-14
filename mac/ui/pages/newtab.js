// Bruhza new tab page: speed dial and Shields stats.
const page = window.bruhzaPage;
const $ = (s) => document.querySelector(s);

function favicon(url) {
  try { return new URL('/favicon.ico', url).toString(); } catch { return ''; }
}

async function load() {
  if (!page) return;
  const d = await page.data();
  if (!d) return;
  $('#today').textContent = d.today.toLocaleString();
  $('#week').textContent = d.week.toLocaleString();
  $('#total').textContent = d.total.toLocaleString();
  if (d.tor) { document.title = 'Tor tab'; $('#tor-note').hidden = false; }
  const grid = $('#dials');
  grid.replaceChildren();
  d.dials.forEach((dial, i) => {
    const a = document.createElement('a');
    a.className = 'dial'; a.href = dial.url;
    const tile = document.createElement('span'); tile.className = 'tile';
    const img = document.createElement('img'); img.src = favicon(dial.url); img.alt = '';
    img.onerror = () => { const l = document.createElement('span'); l.className = 'letter'; l.textContent = dial.name[0] || '?'; img.replaceWith(l); };
    tile.append(img);
    const rm = document.createElement('button');
    rm.className = 'rm'; rm.textContent = '×'; rm.setAttribute('aria-label', `Remove ${dial.name}`);
    rm.onclick = (e) => { e.preventDefault(); page.removeDial(i); setTimeout(load, 50); };
    const name = document.createElement('span'); name.textContent = dial.name;
    a.append(tile, rm, name);
    grid.append(a);
  });
  const add = document.createElement('a');
  add.className = 'dial'; add.href = '#';
  add.innerHTML = '<span class="tile"><span class="letter">+</span></span><span>Add</span>';
  add.onclick = (e) => { e.preventDefault(); $('#add-form').hidden = false; $('#add-name').focus(); };
  grid.append(add);
}

$('#search').addEventListener('submit', (e) => { e.preventDefault(); if ($('#q').value.trim()) page.go($('#q').value); });
$('#add-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!$('#add-url').value.trim()) return;
  page.addDial({ name: $('#add-name').value.trim(), url: $('#add-url').value.trim() });
  $('#add-name').value = ''; $('#add-url').value = ''; $('#add-form').hidden = true;
  setTimeout(load, 50);
});
load();
setInterval(load, 15000);
