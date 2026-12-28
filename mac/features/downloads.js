// Downloads: saved straight to the Downloads folder, with progress shown in the side panel.
const fs = require('fs');
const path = require('path');

function freePath(dir, name) {
  const { name: base, ext } = path.parse(name || 'download');
  let file = path.join(dir, base + ext);
  for (let i = 1; fs.existsSync(file); i++) file = path.join(dir, `${base} (${i})${ext}`);
  return file;
}
class Downloads {
  constructor({ dir, saved = [], onChange, onDone }) {
    Object.assign(this, { dir, onChange, onDone });
    this.items = saved; // newest first: {id, name, path, url, state, received, total, started}
    this.live = new Map();
    this.taken = new Set(); // paths promised to downloads that have not written anything yet
  }
  attach(item, { isPrivate = false } = {}) {
    let file = freePath(this.dir, item.getFilename());
    for (let i = 1; this.taken.has(file); i++) {
      const p = path.parse(item.getFilename() || 'download');
      file = freePath(this.dir, `${p.name} (${i})${p.ext}`);
    }
    this.taken.add(file);
    item.setSavePath(file);
    const d = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: path.basename(file), path: file, url: item.getURL().slice(0, 2000), state: 'progressing', received: 0, total: item.getTotalBytes(), started: Date.now(), isPrivate };
    this.items.unshift(d);
    this.items = this.items.slice(0, 100);
    this.live.set(d.id, item);
    item.on('updated', (_e, state) => {
      d.state = state === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progressing';
      d.received = item.getReceivedBytes(); d.total = item.getTotalBytes();
      this.onChange();
    });
    item.once('done', (_e, state) => {
      d.state = state; d.received = item.getReceivedBytes();
      this.live.delete(d.id); this.taken.delete(file);
      this.onChange(true);
      if (state === 'completed') this.onDone(d);
    });
    this.onChange();
  }
  toSave() { return this.items.filter(d => !d.isPrivate).map(d => (this.live.has(d.id) ? { ...d, state: 'cancelled' } : d)); }
  get(id) { return this.items.find(d => d.id === id); }
  act(id, action) {
    const item = this.live.get(id);
    if (action === 'cancel') item?.cancel();
    if (action === 'pause') { item?.pause(); const d = this.get(id); if (d && item) d.state = 'paused'; }
    if (action === 'resume') { item?.resume(); const d = this.get(id); if (d && item) d.state = 'progressing'; }
    if (action === 'forget') this.items = this.items.filter(d => d.id !== id || this.live.has(id));
    this.onChange(true);
  }
  clear() { this.items = this.items.filter(d => this.live.has(d.id)); this.onChange(true); }
}
module.exports = { Downloads };
