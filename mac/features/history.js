// Browsing history, kept only on this Mac. One entry per address, newest visit wins. Tor tabs never reach it.
const fs = require('fs');

const MAX = 10000;
class History {
  constructor(file) {
    this.file = file;
    this.map = new Map(); // url -> {url, title, last, visits}
    this.timer = null;
    try { for (const e of JSON.parse(fs.readFileSync(file, 'utf8'))) this.map.set(e.url, e); } catch { /* first run */ }
  }
  save() { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 2000); }
  flush() {
    clearTimeout(this.timer);
    let list = [...this.map.values()];
    if (list.length > MAX) {
      list = list.sort((a, b) => b.last - a.last).slice(0, MAX);
      this.map = new Map(list.map(e => [e.url, e]));
    }
    try { fs.writeFileSync(this.file, JSON.stringify(list), { mode: 0o600 }); } catch (e) { console.error(e); }
  }
  add(url, title = '') {
    if (!/^https?:/.test(url) || url.length > 4000) return;
    const e = this.map.get(url) || { url, title: '', visits: 0 };
    e.last = Date.now(); e.visits++; if (title) e.title = title;
    this.map.set(url, e);
    this.save();
  }
  setTitle(url, title) { const e = this.map.get(url); if (e && title) { e.title = title.slice(0, 300); this.save(); } }
  remove(url) { this.map.delete(url); this.save(); }
  /** Forget everything visited since `since` (0 = all of it). */
  clear(since = 0) { for (const [k, e] of this.map) if (e.last >= since) this.map.delete(k); this.flush(); }
  /** Entries containing every word of `q`, newest first. */
  search(q = '', { limit = 200, from = 0, to = Infinity } = {}) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return [...this.map.values()]
      .filter(e => e.last >= from && e.last <= to && words.every(w => (e.title + ' ' + e.url).toLowerCase().includes(w)))
      .sort((a, b) => b.last - a.last).slice(0, limit);
  }
  /** Best matches while typing: frequent and recent pages first, address matches ahead of title matches. */
  suggest(q, limit = 6) {
    const s = q.toLowerCase();
    const score = (e) => {
      const bare = e.url.replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();
      const days = (Date.now() - e.last) / 864e5;
      return (bare.startsWith(s) ? 6 : 0) + Math.min(5, Math.log2(e.visits + 1)) + 4 / (1 + days) - bare.length / 200;
    };
    return this.search(q, { limit: MAX }).map(e => [score(e), e]).sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  }
}
module.exports = { History };
