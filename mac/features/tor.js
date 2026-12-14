// Bruhza Tor tabs (Brave-style "Private window with Tor").
// Uses the Tor daemon: installed with Homebrew (`brew install tor`) or bundled next to the app.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const SOCKS_PORT = 9155;

class Tor {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.proc = null;
    this.progress = 0;
    this.ready = null;
    this.error = '';
  }
  binary() {
    const candidates = [
      process.env.BRUHZA_TOR,
      path.join(process.resourcesPath || '', 'tor', 'tor'),
      '/opt/homebrew/bin/tor', '/usr/local/bin/tor', '/usr/bin/tor'
    ].filter(Boolean);
    for (const c of candidates) if (fs.existsSync(c)) return c;
    try { return execFileSync('/usr/bin/which', ['tor']).toString().trim() || null; } catch { return null; }
  }
  get proxy() { return `socks5://127.0.0.1:${SOCKS_PORT}`; }
  /** Starts Tor once; resolves when it has connected to the Tor network. */
  start(onProgress) {
    if (this.ready) return this.ready;
    const bin = this.binary();
    if (!bin) {
      this.error = 'Tor is not installed. Install it with Homebrew: brew install tor';
      return Promise.reject(new Error(this.error));
    }
    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    this.ready = new Promise((resolve, reject) => {
      this.proc = spawn(bin, ['--SocksPort', String(SOCKS_PORT), '--DataDirectory', this.dataDir, '--ClientOnly', '1', '--Log', 'notice stdout']);
      const onData = (buf) => {
        const m = String(buf).match(/Bootstrapped (\d+)%/g);
        if (m) {
          this.progress = parseInt(m[m.length - 1].match(/\d+/)[0], 10);
          onProgress?.(this.progress);
          if (this.progress >= 100) resolve();
        }
      };
      this.proc.stdout.on('data', onData);
      this.proc.stderr.on('data', onData);
      this.proc.on('exit', (code) => {
        this.ready = null; this.proc = null; this.progress = 0;
        this.error = `Tor stopped (code ${code})`;
        reject(new Error(this.error));
      });
    });
    return this.ready;
  }
  stop() { try { this.proc?.kill(); } catch { } }
}
module.exports = { Tor, SOCKS_PORT };
