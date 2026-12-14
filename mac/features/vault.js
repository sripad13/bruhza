// Bruhza Passwords: a Safari Keychain-style password manager.
// The vault is encrypted on disk with the OS keychain (Electron safeStorage).
const fs = require('fs');
const crypto = require('crypto');

class Vault {
  constructor(file, safeStorage) {
    this.file = file;
    this.safe = safeStorage;
    this.items = []; // {id, origin, username, password, updated, deleted?}
    this.never = []; // origins the user said "never save" for
    this.load();
  }
  load() {
    try {
      const buf = fs.readFileSync(this.file);
      const text = this.safe.isEncryptionAvailable() ? this.safe.decryptString(buf) : buf.toString('utf8');
      const d = JSON.parse(text);
      this.items = d.items || [];
      this.never = d.never || [];
    } catch { /* new vault */ }
  }
  save() {
    const text = JSON.stringify({ items: this.items, never: this.never });
    const data = this.safe.isEncryptionAvailable() ? this.safe.encryptString(text) : Buffer.from(text);
    fs.writeFileSync(this.file, data, { mode: 0o600 });
  }
  live() { return this.items.filter(i => !i.deleted); }
  forOrigin(origin) {
    return this.live().filter(i => i.origin === origin).sort((a, b) => b.updated - a.updated);
  }
  has(origin, username, password) {
    return this.live().some(i => i.origin === origin && i.username === username && i.password === password);
  }
  upsert({ origin, username, password }) {
    const now = Date.now();
    const found = this.items.find(i => i.origin === origin && i.username === username);
    if (found) Object.assign(found, { password, updated: now, deleted: false });
    else this.items.push({ id: crypto.randomUUID(), origin, username, password, updated: now });
    this.save();
  }
  remove(id) {
    const i = this.items.find(x => x.id === id);
    if (i) { i.deleted = true; i.password = ''; i.updated = Date.now(); this.save(); }
  }
  addNever(origin) { if (!this.never.includes(origin)) { this.never.push(origin); this.save(); } }
  /** Merge items from sync: newest change per origin+username wins (deletions included). */
  merge(remote = []) {
    const key = (i) => `${i.origin}\n${i.username}`;
    const map = new Map(this.items.map(i => [key(i), i]));
    for (const r of remote) {
      const l = map.get(key(r));
      if (!l || r.updated > l.updated) map.set(key(r), r);
    }
    this.items = [...map.values()];
    this.save();
  }
  static generate(len = 20) {
    const sets = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '-_.!?@#'];
    const all = sets.join('');
    const pick = (s) => s[crypto.randomInt(s.length)];
    const chars = sets.map(pick);
    while (chars.length < len) chars.push(pick(all));
    for (let i = chars.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    return chars.join('');
  }
}
module.exports = { Vault };
