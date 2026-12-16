// Bruhza page tools. Injected into web pages by the Mac app (executeJavaScript) and the
// Android app (evaluateJavascript). A copy lives in android/app/src/main/assets/page-tools.js,
// so keep the two files identical. Safe to inject more than once.
(function () {
  if (window.__bruhza) return;

  const state = { dark: false, speed: 1, readingNow: false };
  let darkEl = null;
  let speedHooked = false;

  const DARK_CSS =
    'html{filter:invert(.92) hue-rotate(180deg)!important;background:#fff}' +
    'img,video,picture,canvas,svg,iframe{filter:invert(1) hue-rotate(180deg)!important}';

  function setDark(on) {
    state.dark = !!on;
    if (state.dark) {
      if (!darkEl) { darkEl = document.createElement('style'); darkEl.id = 'bruhza-dark'; darkEl.textContent = DARK_CSS; }
      (document.head || document.documentElement).appendChild(darkEl);
    } else if (darkEl) {
      darkEl.remove();
    }
    return state.dark;
  }

  function setSpeed(rate) {
    state.speed = rate;
    document.querySelectorAll('video,audio').forEach((m) => { m.playbackRate = rate; });
    if (!speedHooked) {
      // Media that starts later (next video in a feed) gets the same speed.
      document.addEventListener('play', (e) => {
        const tag = e.target && e.target.tagName;
        if (tag === 'VIDEO' || tag === 'AUDIO') e.target.playbackRate = state.speed;
      }, true);
      speedHooked = true;
    }
    return state.speed;
  }

  // The part of the page a person came to read: the article, or the largest text block.
  function articleRoot() {
    const picks = ['article', 'main', '[role=main]', '.post-content', '.article-body', '#content'];
    for (const sel of picks) {
      const el = document.querySelector(sel);
      if (el && el.innerText && el.innerText.trim().length > 400) return el;
    }
    return document.body;
  }

  function readableBlocks() {
    const root = articleRoot();
    const out = [];
    root.querySelectorAll('h1,h2,h3,p,li,blockquote').forEach((el) => {
      const text = (el.innerText || '').trim();
      if (text.length < 2) return;
      if (el.closest('nav,footer,aside,form,header') && el.tagName === 'LI') return;
      out.push({ tag: el.tagName, text });
    });
    return out;
  }

  function closeReader() {
    const old = document.getElementById('bruhza-reader');
    if (old) old.remove();
    return false;
  }

  function reader() {
    if (document.getElementById('bruhza-reader')) return closeReader();
    const blocks = readableBlocks();
    const wrap = document.createElement('div');
    wrap.id = 'bruhza-reader';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483647;overflow:auto;background:#f6f3ec;color:#1d1d1f;' +
      'font:19px/1.6 Georgia,"Iowan Old Style",serif;padding:56px 20px 80px;box-sizing:border-box';
    const col = document.createElement('article');
    col.style.cssText = 'max-width:680px;margin:0 auto';
    blocks.forEach((b) => {
      const el = document.createElement(/^H[1-3]$/.test(b.tag) ? b.tag.toLowerCase() : 'p');
      el.textContent = b.text;
      el.style.margin = '0 0 .9em';
      col.appendChild(el);
    });
    if (!blocks.length) {
      const p = document.createElement('p'); p.textContent = 'No readable text was found on this page.'; col.appendChild(p);
    }
    const close = document.createElement('button');
    close.textContent = 'Close';
    close.style.cssText = 'position:fixed;top:14px;right:14px;font:14px system-ui;padding:6px 12px;border-radius:8px;border:0;background:#1d1d1f;color:#D4F20A;cursor:pointer';
    close.onclick = closeReader;
    wrap.appendChild(col);
    wrap.appendChild(close);
    document.documentElement.appendChild(wrap);
    return true;
  }

  // Returns true when reading starts, false when it stops.
  function readAloud() {
    if (!('speechSynthesis' in window)) return false;
    if (window.speechSynthesis.speaking) { window.speechSynthesis.cancel(); state.readingNow = false; return false; }
    const text = readableBlocks().map((b) => b.text).join('. ').slice(0, 20000);
    if (!text) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1;
    u.onend = () => { state.readingNow = false; };
    state.readingNow = true;
    window.speechSynthesis.speak(u);
    return true;
  }

  // Focus timers: a full-page notice when a site's daily time limit is used up.
  function block(message) {
    unblock();
    const d = document.createElement('div');
    d.id = 'bruhza-block';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#0A0A0B;color:#fff;display:flex;' +
      'flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:24px;' +
      'font:18px -apple-system,system-ui,sans-serif;box-sizing:border-box';
    const h = document.createElement('div');
    h.textContent = 'Time limit reached';
    h.style.cssText = 'color:#D4F20A;font-size:28px;font-weight:700;margin-bottom:12px';
    const p = document.createElement('div');
    p.textContent = message || 'You set a daily limit for this site.';
    p.style.cssText = 'color:#9a9aa0;max-width:420px;line-height:1.5';
    d.appendChild(h);
    d.appendChild(p);
    document.documentElement.appendChild(d);
    return true;
  }

  function unblock() {
    const old = document.getElementById('bruhza-block');
    if (old) old.remove();
    return false;
  }

  window.__bruhza = {
    dark: setDark,
    speed: setSpeed,
    reader: reader,
    readAloud: readAloud,
    block: block,
    unblock: unblock,
    status: () => ({ dark: state.dark, speed: state.speed, reading: state.readingNow })
  };
})();
