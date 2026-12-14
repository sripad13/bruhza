// Bruhza Sync: end-to-end encrypted sync between Mac and Android through a tiny relay server.
// The server only ever sees an encrypted blob, stored under a hash of your sync passphrase.
// Format (shared with Android): base64( iv[12] | AES-256-GCM ciphertext | tag[16] ),
// key = PBKDF2-SHA256(passphrase, "bruhza-sync-v1", 100000 rounds), id = sha256hex("bruhza-id:" + passphrase).
const crypto = require('crypto');

function deriveKeys(passphrase) {
  return {
    id: crypto.createHash('sha256').update('bruhza-id:' + passphrase).digest('hex'),
    key: crypto.pbkdf2Sync(passphrase, 'bruhza-sync-v1', 100000, 32, 'sha256')
  };
}
function encrypt(key, obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, ct, c.getAuthTag()]).toString('base64');
}
function decrypt(key, b64) {
  const b = Buffer.from(b64, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(b.length - 16));
  return JSON.parse(Buffer.concat([d.update(b.subarray(12, b.length - 16)), d.final()]).toString('utf8'));
}

/**
 * One round of sync. `local` describes this device; returns the merged document
 * plus tabs that other devices sent to this one.
 */
async function syncRound({ server, passphrase, deviceId, device, passwords, collections, outbox }, fetchFn) {
  const { id, key } = deriveKeys(passphrase);
  const url = server.replace(/\/+$/, '') + '/v1/' + id;
  let remote = { v: 1, devices: {}, passwords: [], collections: {}, sent: [] };
  const r = await fetchFn(url);
  if (r.status === 200) {
    try { remote = { ...remote, ...decrypt(key, await r.text()) }; }
    catch { throw new Error('Wrong sync passphrase for this account.'); }
  } else if (r.status !== 404) throw new Error(`Sync server error (${r.status})`);

  const now = Date.now();
  remote.devices[deviceId] = { ...device, seen: now };

  // passwords: newest change wins per origin+username
  const k = (i) => `${i.origin}\n${i.username}`;
  const pw = new Map((remote.passwords || []).map(i => [k(i), i]));
  for (const l of passwords) { const r2 = pw.get(k(l)); if (!r2 || l.updated > r2.updated) pw.set(k(l), l); }
  remote.passwords = [...pw.values()];

  // collections: newest version of each collection wins
  for (const [name, c] of Object.entries(collections)) {
    const rc = remote.collections[name];
    if (!rc || (c.updated || 0) > (rc.updated || 0)) remote.collections[name] = c;
  }

  // sent tabs (Handoff): take the ones addressed to us, add our outbox, drop anything older than a week
  const inbox = [];
  remote.sent = (remote.sent || []).filter(s => {
    if (now - s.ts > 7 * 864e5) return false;
    if (s.from !== deviceId && (s.to === deviceId || s.to === 'all') && !(s.got || []).includes(deviceId)) {
      inbox.push(s);
      if (s.to === deviceId) return false;
      s.got = [...(s.got || []), deviceId];
    }
    return true;
  });
  remote.sent.push(...outbox);

  const put = await fetchFn(url, { method: 'PUT', body: encrypt(key, remote), headers: { 'content-type': 'text/plain' } });
  if (!put.ok) throw new Error(`Sync server error (${put.status})`);
  return { remote, inbox };
}

module.exports = { deriveKeys, encrypt, decrypt, syncRound };
