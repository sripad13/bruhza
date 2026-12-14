// Bruhza Sync relay: stores one end-to-end encrypted blob per sync account.
// It never sees passwords, tabs or your passphrase: only an opaque id and ciphertext.
const MAX_BYTES = 5 * 1024 * 1024;
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, PUT, OPTIONS',
  'access-control-allow-headers': 'content-type'
};

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const m = new URL(req.url).pathname.match(/^\/v1\/([a-f0-9]{64})$/);
    if (!m) return new Response('Bruhza sync relay is running.', { headers: CORS });
    const id = m[1];

    if (req.method === 'GET') {
      const blob = await env.BRUHZA.get(id);
      return blob === null
        ? new Response('not found', { status: 404, headers: CORS })
        : new Response(blob, { headers: { ...CORS, 'content-type': 'text/plain', 'cache-control': 'no-store' } });
    }
    if (req.method === 'PUT') {
      const body = await req.text();
      if (body.length > MAX_BYTES) return new Response('too large', { status: 413, headers: CORS });
      if (!/^[A-Za-z0-9+/=]+$/.test(body)) return new Response('bad request', { status: 400, headers: CORS });
      await env.BRUHZA.put(id, body);
      return new Response(null, { status: 204, headers: CORS });
    }
    return new Response('method not allowed', { status: 405, headers: CORS });
  }
};
