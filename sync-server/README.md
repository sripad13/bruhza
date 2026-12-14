# Bruhza Sync server

A tiny Cloudflare Worker that relays Bruhza's encrypted sync data between your devices
(passwords, collections, open tabs and "send tab to device"). Everything is encrypted on
your devices with your sync passphrase before upload, so the server only stores ciphertext.

## Deploy (free Cloudflare account, ~5 minutes)

```bash
cd sync-server
npx wrangler login
npx wrangler kv namespace create BRUHZA     # copy the id into wrangler.toml
npx wrangler deploy                         # prints https://bruhza-sync.<you>.workers.dev
```

Then in Bruhza on each device: **Sync** → paste that URL and the **same passphrase** → Turn on sync.
Use a long passphrase: it is the only key to your synced passwords.
