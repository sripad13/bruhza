# Bruhza

A private, fast browser for **Mac** and **Android** that takes the standout feature from each major browser.

**Download for Android:** [Bruhza.apk (latest build)](https://github.com/sripad13/bruhza/releases/latest/download/Bruhza.apk)

| From | Feature | Mac | Android |
|---|---|---|---|
| **Chrome** | Extensions from the Chrome Web Store | ✅ "Add to Chrome" works, and extension buttons show in the toolbar | ❌ Android WebView can't run extensions |
| **Chrome** | Sync | ✅ Bruhza Sync (end-to-end encrypted) | ✅ |
| **Safari** | Keychain-style passwords | ✅ Saves passwords and fills them when you click a login field; encrypted with the macOS keychain | ✅ Encrypted with the Android Keystore |
| **Safari** | Handoff | ✅ Send a tab to your phone, and see your phone's open tabs | ✅ |
| **Safari** | Battery life | ✅ Battery saver: idle tabs sleep after 5 minutes on battery | ✅ |
| **Edge** | AI side panel (Copilot-style) | ✅ Bruhza AI reads the page and your tabs | ✅ |
| **Edge** | Sleeping tabs | ✅ | ✅ |
| **Edge** | Vertical tabs, Collections | ✅ | Tab list + Collections |
| **Firefox** | Multi-account container tabs | ✅ Personal, Work, Banking and Shopping, each with its own cookies and logins | ✅ (needs WebView 110+) |
| **Brave** | Shields: ad and tracker blocking | ✅ | ✅ (also blocks third-party cookies and upgrades to HTTPS) |
| **Brave** | Tor private tabs | ✅ Needs Tor installed (`brew install tor`) | ✅ Tor mode through the Orbot app |
| **Vivaldi** | Tab tiling | ✅ Up to 4 tabs side by side | ✅ Split screen with 2 tabs |
| **Vivaldi** | Feed reader (RSS) | ✅ | ✅ |
| **Vivaldi** | Mail | Gmail and Outlook in the sidebar | Mail shortcuts in the ⋮ menu |
| **Opera** | Sidebar messengers | ✅ WhatsApp, Telegram, Messenger, YouTube Music | — |
| **Opera** | Workspaces, speed dial | ✅ | ✅ |
| **Opera** | VPN | ✅ Routes through your VPN provider's server | ✅ |
| **Arc / Yalqen** | Command menu | ✅ ⇧⌘P: every page tool and browser action in one list | ✅ Commands in the ⋮ menu, with search |
| **Arc / Yalqen** | Reader view | ✅ ⇧⌘R: the article alone, in a reading font | ✅ |
| **Arc / Yalqen** | Dark page | ✅ ⇧⌘D: darkens any page | ✅ |
| **Arc / Yalqen** | Read aloud | ✅ ⌥⌘A: reads the article with the system voice | ✅ Where the WebView supports speech |
| **Arc / Yalqen** | Video speed | ✅ 1×, 2× or 4× on any site, including the next video | ✅ |
| **Arc / Yalqen** | Saved sessions | ✅ Save the open pages as a named set and restore it later | ✅ |
| **Arc / Yalqen** | Bookmark import | ✅ Chrome, Brave or Edge bookmarks into Collections | — |
| **Extra** | Clean links | ✅ Strips tracking codes such as `utm_` and `fbclid` on navigation | ✅ |
| **Extra** | Archived copy | ✅ Opens the Internet Archive's saved copy of a page | ✅ |
| **Basics** | Find in page, history, downloads, reopen closed tab | ✅ ⌘F, ⌘Y, ⌥⌘L, ⇧⌘T | Find and downloads |
| **Basics** | Address suggestions | ✅ From open tabs, history and collections; nothing is sent while you type | — |
| **Tabs** | Pin, reorder, mute, picture in picture | ✅ Drag tabs to reorder or pin | — |
| **AI** | Act on tabs, search history | ✅ Group, close and find tabs, with Undo | — |
| **Site tools** | Boosts | ✅ Hide elements, change font, size or CSS per site | — |
| **Site tools** | Page watcher | ✅ Hourly check for price or text changes while Bruhza is open | — |
| **Tabs** | Auto-tidy | ✅ Puts away tabs unused for some days (off until you turn it on in Settings) | — |
| **Safari** | Touch ID for passwords | ✅ Before showing or copying a password | — |
| **Focus** | Daily site time limits | ✅ Set 15 to 120 minutes a day per site from View → Site Time Limit | ✅ Commands → Time limit |
| **Sync** | Folder sync | ✅ Use a folder in iCloud Drive or Dropbox instead of a server | ✅ Pick a folder from Sync |
| **Design** | Address bar at the bottom | ✅ Docked under the page, within easy reach of the tab list and tools | ✅ |
| **Design** | Island bar | — | ✅ The page fills the screen; a floating pill slides away while you read |
| **Design** | Space colours | ✅ The workspace colour tints the whole interface | ✅ Tints the pill, AI button, tab switcher and new tab page; swipe the pill to switch spaces |
| **Design** | Card stack tabs | — | ✅ Tabs as stacked page cards: swipe sideways to close, long-press to split |

```
mac/           Electron app (Chromium engine)
android/       Native Kotlin app (Android System WebView, also Chromium)
sync-server/   Tiny Cloudflare Worker that relays encrypted sync data
```

## Mac: run and build

You need Node.js 20 or newer.

```bash
cd mac
npm install
npm start            # run Bruhza
npm run dist:mac     # build a .dmg and .zip for Apple silicon and Intel (in mac/dist)
```

| Shortcut | Action |
|---|---|
| ⌘T / ⇧⌘N | New tab / new Tor tab |
| ⌘-click a tab | Tile it next to the current tab |
| Right-click a tab | Tile, open it in a container, send it to a device, move it to a workspace |
| ⌘F / ⌘G | Find in page / next match |
| ⌘Y / ⌥⌘L | History / downloads |
| ⇧⌘T | Reopen closed tab |
| ⌘1–⌘9 | Go to a tab |
| ⌘P | Print, or save as PDF |
| ⌘\ | Show or hide the sidebar |
| ⌥⌘M | Mute the tab |
| ⌘K | Bruhza AI |
| ⌥⌘P / ⌥⌘R | Passwords / Feeds |
| ⇧⌘H | Send the page to your devices |
| ⇧⌘P | Command menu |
| ⇧⌘R / ⇧⌘D | Reader view / dark page |
| ⌥⌘A | Read aloud |
| ⇧⌘U | Find an archived copy of the page |
| View → Site Time Limit | Set or lift a daily limit for this site |
| ⌘D | Save the page to a collection |

**Extensions:** open **Extensions → Get Extensions from Chrome Web Store** and click **Add to Chrome**. Most extensions work, including Dark Reader, password managers and uBlock Origin Lite. A few that need deep Chrome internals may not.

**Tor tabs:** install Tor once with `brew install tor`. Bruhza starts it when you open a Tor tab. Tor tabs keep nothing after you close them.

**Shipping:** sign and notarize with an Apple Developer ID ($99/year) so other people's Macs don't show a warning.

**Updates:** Bruhza checks this repo once a day for a release tagged `mac-vX.Y.Z` (matching `version` in `mac/package.json`) and offers its page. Create it with `gh release create mac-v0.2.0 <file> --latest=false`, so the Android download link keeps working. Updates that install themselves need an Apple Developer ID.

## Android: install and build

- **Install:** open the APK link above on your phone and allow installs from your browser when asked. Every push to `main` rebuilds it automatically.
- **Tor mode:** install **Orbot** (the Tor Project's app) from Google Play, then turn on Tor mode in ⋮ → Shields, Tor & VPN.
- **Build it yourself:** open `android/` in Android Studio and press Run.

## Sync (passwords, collections, open tabs, send tab)

Sync runs through a tiny server that only ever stores encrypted data. Set it up once (free Cloudflare account, about 5 minutes):

```bash
cd sync-server
npx wrangler login
npx wrangler kv namespace create BRUHZA   # paste the id into wrangler.toml
npx wrangler deploy                       # prints your server address
```

Then on each device, open **Sync** and enter that address and the **same passphrase**.

## Bruhza AI

Paste an Anthropic API key in Settings. Before a public release, send AI requests through your own server so no key ships inside the app.

## VPN

Paste a SOCKS5 or HTTP proxy address from your VPN provider. A free built-in VPN like Opera's means running your own proxy servers.
