# Bruhza browser

Bruhza is a private, fast browser for Mac and Android that mixes:

| From | In Bruhza |
|---|---|
| **Brave** | Shields: ad and tracker blocking with a per-page counter, an on/off switch for each site, and stats. Android also upgrades links to HTTPS and blocks third-party cookies. |
| **Opera** | A sidebar with workspaces (Work / Personal / Shopping) and messenger panels (WhatsApp, Telegram, Messenger, YouTube Music), speed dial and a VPN switch. |
| **Edge** | Vertical tabs, sleeping tabs (idle tabs unload to save memory), Collections and an AI side panel that can read the page and your tabs. |

```
mac/       Electron app (Chromium engine). Builds Bruhza.dmg for Apple silicon and Intel Macs.
android/   Native Kotlin app (Android System WebView, also Chromium). Open in Android Studio.
```

## Mac: run and build

You need Node.js 20 or newer.

```bash
cd mac
npm install
npm start            # run Bruhza in development
npm run dist:mac     # build dist/Bruhza-0.1.0-arm64.dmg and the x64 build
```

The first launch downloads the Shields filter lists (EasyList, EasyPrivacy and Ghostery's lists) and caches them.

Shortcuts: ⌘T new tab · ⌘W close tab · ⌘L address bar · ⌘K Bruhza AI · ⌘D save to a collection · ⇧⌘S Shields · ⌃Tab next tab.

**Shipping to other people:** an unsigned app triggers a macOS Gatekeeper warning. To avoid it, sign and notarize the app with an Apple Developer ID ($99/year). See electron-builder's "Code Signing" docs and set `CSC_LINK`, `APPLE_ID` and `APPLE_APP_SPECIFIC_PASSWORD`.

## Android: run and build

1. Open the `android` folder in Android Studio (Ladybug or newer). It downloads Gradle and the SDK.
2. Press **Run** to install on a phone or emulator (Android 8.0+).
3. To publish: **Build → Generate Signed App Bundle** and upload the `.aab` to Google Play.

## Setting up the extras

**Bruhza AI:** open Settings (the gear icon on Mac, ⋮ → Settings on Android). Paste an Anthropic API key from console.anthropic.com. The default model is `claude-sonnet-5-5`, and you can change it there. Each person uses their own key. Before a public launch, route requests through your own server so you don't ship a key inside the app.

**VPN:** Opera can offer a free VPN because it runs its own proxy servers. Bruhza has the switch and the routing built in, but it needs a server:

- Paste a SOCKS5 or HTTP proxy address from any VPN provider that offers one (many do), e.g. `socks5://host:1080`. Bruhza then sends all browsing through it.
- For a free, built-in VPN like Opera's, you need to run or rent proxy servers and fill in the address by default.

The VPN covers browsing traffic only, not other apps.

## What's not built yet

These are ideas for later versions:

- Bookmarks and history pages
- Sync between Mac and Android
- Brave Rewards-style crypto payments
- Fingerprinting protection
- Chrome extensions on Mac (Electron supports only some extension APIs)
- A Windows build (`npm run dist:win` works, but it's untested)
