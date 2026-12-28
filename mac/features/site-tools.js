// Scripts that Bruhza runs inside a page (in an isolated world) for Boosts and the page watcher.
const SELECTOR = `
const cssPath = (el) => {
  const one = (s) => { try { return document.querySelectorAll(s).length === 1; } catch { return false; } };
  const parts = [];
  for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
    if (n.id && !/\\d{4,}/.test(n.id) && one('#' + CSS.escape(n.id))) { parts.unshift('#' + CSS.escape(n.id)); break; }
    let s = CSS.escape(n.localName);
    const same = n.parentElement ? [...n.parentElement.children].filter(c => c.localName === n.localName) : [];
    if (same.length > 1) s += ':nth-of-type(' + (same.indexOf(n) + 1) + ')';
    parts.unshift(s);
    if (one(parts.join(' > '))) break;
  }
  return parts.join(' > ');
};`;
// Click an element to choose it; Esc cancels. Resolves to a CSS selector or null.
const PICK = `(() => { ${SELECTOR}
return new Promise((resolve) => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #D4F20A;background:rgba(212,242,10,.18);border-radius:4px;';
  const tip = document.createElement('div');
  tip.textContent = 'Click what you want to hide. Esc to cancel.';
  tip.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;left:50%;top:16px;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:#0A0A0B;color:#F2F2F3;font:13px -apple-system,sans-serif;';
  document.documentElement.append(box, tip);
  let cur = null;
  const done = (v) => { box.remove(); tip.remove(); for (const [t, f] of on) removeEventListener(t, f, true); clearTimeout(timer); resolve(v); };
  const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  const on = [
    ['mousemove', (e) => { cur = document.elementFromPoint(e.clientX, e.clientY); if (!cur) return; const r = cur.getBoundingClientRect();
      Object.assign(box.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }],
    ['mousedown', stop], ['mouseup', stop],
    ['click', (e) => { stop(e); const el = document.elementFromPoint(e.clientX, e.clientY) || cur; done(el && el !== document.body && el !== document.documentElement ? cssPath(el) : null); }],
    ['keydown', (e) => { if (e.key === 'Escape') { stop(e); done(null); } }]
  ];
  for (const [t, f] of on) addEventListener(t, f, true);
  const timer = setTimeout(() => done(null), 60000);
}); })()`;
// The element around the selected text, for "watch this part of the page".
const SELECTION = `(() => { ${SELECTOR}
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null;
  let n = s.getRangeAt(0).commonAncestorContainer; if (n.nodeType !== 1) n = n.parentElement;
  return n && n !== document.body ? cssPath(n) : null; })()`;
// What a watched page says now: the chosen part, else its price, else its main text.
const read = (selector) => `(() => {
  const tidy = (s) => (s || '').replace(/\\s+/g, ' ').trim().slice(0, 20000);
  const sel = ${JSON.stringify(selector || '')};
  if (sel) { const el = document.querySelector(sel); return el ? { kind: 'part', text: tidy(el.innerText) } : null; }
  const m = document.querySelector('meta[property="product:price:amount"],meta[property="og:price:amount"],[itemprop=price]');
  let price = m && (m.content || m.getAttribute('content') || m.innerText);
  if (!price) for (const s of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const find = (o) => { if (!o || typeof o !== 'object') return null; if (o.offers) { const f = [].concat(o.offers)[0]; const p = f && (f.price ?? f.lowPrice); if (p != null) return p + (f.priceCurrency ? ' ' + f.priceCurrency : ''); }
        for (const v of Object.values(o)) { const r = find(v); if (r) return r; } return null; };
      price = find(JSON.parse(s.textContent)); if (price) break;
    } catch {}
  }
  if (price) return { kind: 'price', text: tidy(String(price)) };
  const main = document.querySelector('main,article,[role=main]') || document.body;
  return { kind: 'page', text: tidy(main && main.innerText) };
})()`;

const safeSelector = (s) => typeof s === 'string' && s.length > 0 && s.length < 1000 && !/[{}<;@]|\/\*/.test(s);
const FONTS = { sans: '-apple-system, system-ui, sans-serif', serif: 'ui-serif, Georgia, serif', mono: 'ui-monospace, Menlo, monospace' };
function boostCss(b) {
  if (!b || b.off) return '';
  const out = [];
  const hide = (b.hidden || []).filter(safeSelector);
  for (const s of hide) out.push(`${s} { display: none !important; }`);
  if (FONTS[b.font]) out.push(`body, body :not(pre, code, svg, svg *, i, [class*=icon]) { font-family: ${FONTS[b.font]} !important; }`);
  const size = Number(b.size);
  if (size >= 50 && size <= 300 && size !== 100) out.push(`body { zoom: ${size / 100}; }`);
  if (b.css) out.push(b.css);
  return out.join('\n');
}
module.exports = { PICK, SELECTION, read, safeSelector, boostCss };
