// Cloudflare Worker: serves the static page and proxies GraphQL calls to Buffer.
// The Buffer API key is sent per request by the browser (header x-buffer-key) and is
// forwarded upstream; it is never stored or logged here.

const PAGE_HTML = "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>Chirp \u2014 post everywhere at once</title>\n<style>\n  * { box-sizing: border-box; }\n  body {\n    margin: 0;\n    font: 13px/1.4 \"Lucida Grande\", Verdana, Arial, sans-serif;\n    color: #333;\n    background: #c0deed url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40'><rect width='40' height='40' fill='%23c0deed'/><circle cx='20' cy='20' r='1.5' fill='%23a6cde0'/></svg>\");\n  }\n  a { color: #1b95e0; text-decoration: none; }\n  a:hover { text-decoration: underline; }\n  #topbar {\n    background: #1b95e0;\n    border-bottom: 1px solid #0c6fa8;\n    height: 44px;\n    color: #fff;\n    display: flex;\n    align-items: center;\n    padding: 0 14px;\n    gap: 16px;\n  }\n  #topbar .brand { font: bold 22px Georgia, serif; color: #fff; letter-spacing: -0.5px; }\n  #topbar .brand small { font: italic 12px Georgia, serif; opacity: .85; margin-left: 4px; }\n  #topbar .spacer { flex: 1; }\n  #topbar .status { font-size: 12px; opacity: .9; }\n  #wrap {\n    width: 100%;\n    max-width: 640px;\n    margin: 14px auto;\n    padding: 0 12px;\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n  }\n  /* Single column: compose and history first, account setup below */\n  #main { order: 1; min-width: 0; }\n  #side { order: 2; min-width: 0; }\n  @media (max-width: 480px) {\n    #wrap { margin: 8px auto; padding: 0 8px; gap: 10px; }\n    .box { padding: 10px; }\n    .box h2 { margin: -10px -10px 10px; }\n  }\n  .box {\n    background: #fff;\n    border: 1px solid #aac9da;\n    border-radius: 6px;\n    padding: 12px;\n    margin-bottom: 14px;\n    box-shadow: 0 1px 2px rgba(0,0,0,.06);\n  }\n  .box h2 {\n    margin: -12px -12px 10px;\n    padding: 8px 12px;\n    font-size: 13px;\n    background: #e8f4fb;\n    border-bottom: 1px solid #c9e2f0;\n    border-radius: 6px 6px 0 0;\n    color: #2a5d7a;\n  }\n  label { display: block; font-weight: bold; font-size: 12px; margin: 8px 0 3px; color: #555; }\n  input[type=text], input[type=password], input[type=datetime-local], textarea, select {\n    width: 100%;\n    font: inherit;\n    padding: 6px 7px;\n    border: 1px solid #bcd3e0;\n    border-radius: 4px;\n    background: #fdfeff;\n  }\n  /* 16px inputs stop iOS Safari from zooming on focus */\n  textarea { min-height: 120px; resize: vertical; font-size: 16px; }\n  input[type=text], input[type=password], input[type=datetime-local], select { font-size: 16px; min-height: 40px; }\n  button {\n    font: bold 13px Arial, sans-serif;\n    min-height: 40px;\n    padding: 8px 16px;\n    touch-action: manipulation;\n    border-radius: 4px;\n    border: 1px solid #0c6fa8;\n    background: linear-gradient(#4fb6ea, #1b95e0);\n    color: #fff;\n    cursor: pointer;\n  }\n  button:disabled { opacity: .5; cursor: default; }\n  button.ghost { background: #f4f9fc; color: #1b5f87; border-color: #aac9da; }\n  .row { display: flex; gap: 8px; align-items: center; }\n  .muted { color: #888; font-size: 12px; }\n  .counter { font-weight: bold; font-size: 12px; }\n  .counter.warn { color: #d08b00; }\n  .counter.over { color: #c4262e; }\n  .channels label.ch {\n    display: flex; align-items: center; gap: 10px;\n    font-weight: normal; font-size: 15px; margin: 6px 0; color: #333;\n    padding: 10px 8px; min-height: 44px; border: 1px solid #e2eef5; border-radius: 4px; background: #fafdff;\n    cursor: pointer;\n  }\n  .channels input[type=checkbox] { width: 20px; height: 20px; flex-shrink: 0; }\n  #topbar { height: auto; min-height: 44px; padding: 8px 12px; }\n  #topbar .status { white-space: nowrap; }\n  .row { flex-wrap: wrap; }\n  #history .tweet .text { overflow-wrap: anywhere; }\n  .channels img { width: 24px; height: 24px; border-radius: 3px; }\n  .channels .svc { color: #888; font-size: 11px; margin-left: auto; text-transform: uppercase; }\n  .tweet { padding: 10px 2px; border-bottom: 1px solid #e6eef3; display: flex; gap: 10px; }\n  .tweet:last-child { border-bottom: 0; }\n  .tweet .av { width: 40px; height: 40px; border-radius: 4px; background: #1b95e0; color: #fff;\n    display: flex; align-items: center; justify-content: center; font-weight: bold; flex-shrink: 0; }\n  .tweet .who { font-weight: bold; color: #1b5f87; }\n  .tweet .text { font-size: 14px; white-space: pre-wrap; word-wrap: break-word; margin: 2px 0 4px; }\n  .tweet .meta { font-size: 11px; color: #888; }\n  .tag { display: inline-block; font-size: 10px; padding: 1px 5px; border-radius: 3px; background: #e8f4fb; color: #2a5d7a; margin-right: 3px; }\n  .tag.err { background: #fbe6e6; color: #a1262c; }\n  .tag.ok { background: #e4f5e4; color: #2d6b2d; }\n  #log { font-size: 12px; color: #a1262c; min-height: 16px; margin-top: 6px; white-space: pre-wrap; }\n  .profile-card .name { font: bold 16px Georgia, serif; color: #1b5f87; }\n  .profile-card .handle { color: #888; font-size: 12px; }\n  .hidden { display: none !important; }\n  .filebtn {\n    display: inline-block; font: bold 13px Arial, sans-serif; min-height: 40px;\n    line-height: 26px; padding: 7px 14px; border-radius: 4px; cursor: pointer;\n    border: 1px solid #aac9da; background: #f4f9fc; color: #1b5f87;\n  }\n  #imgPreview { gap: 8px; margin-top: 8px; }\n  .thumb { position: relative; width: 84px; }\n  .thumb img { width: 84px; height: 84px; object-fit: cover; border-radius: 4px; border: 1px solid #c9e2f0; display: block; }\n  .thumb button {\n    position: absolute; top: 3px; right: 3px; min-height: 0; width: 24px; height: 24px;\n    padding: 0; border-radius: 12px; font-size: 14px; line-height: 22px; background: #333; border-color: #333;\n  }\n  .thumb .nm { font-size: 10px; color: #888; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }\n  #counter { font-size: 15px; }\n</style>\n</head>\n<body>\n\n<div id=\"topbar\">\n  <div class=\"brand\">Chirp<small>beta</small></div>\n  <div class=\"spacer\"></div>\n  <div class=\"status\" id=\"status\">Not linked</div>\n</div>\n\n<div id=\"wrap\">\n\n  <!-- LEFT SIDEBAR -->\n  <div id=\"side\">\n    <div class=\"box profile-card\">\n      <h2>Your account</h2>\n      <div id=\"linkedBox\">\n        <div class=\"name\" id=\"orgName\">Not linked</div>\n        <div class=\"handle\">Connect Buffer to get started</div>\n      </div>\n    </div>\n\n    <div class=\"box\" id=\"linkBox\">\n      <h2>Link Buffer</h2>\n      <label for=\"apiKey\">Buffer API key</label>\n      <input type=\"password\" id=\"apiKey\" autocomplete=\"off\" placeholder=\"paste your key\">\n      <div class=\"muted\" style=\"margin-top:6px\">\n        Create a key in Buffer's developer settings. It is saved only in this browser\n        and sent to this site's server to call Buffer. It is never stored on the server.\n      </div>\n      <div class=\"row\" style=\"margin-top:8px\">\n        <button id=\"linkBtn\">Link account</button>\n        <button id=\"unlinkBtn\" class=\"ghost hidden\">Unlink</button>\n      </div>\n    </div>\n\n  </div>\n\n  <!-- MAIN COLUMN -->\n  <div id=\"main\">\n\n    <div class=\"box\" id=\"composeBox\">\n      <h2>What's happening?</h2>\n\n      <textarea id=\"text\" placeholder=\"Say it once. Post it everywhere.\"></textarea>\n      <div class=\"row\" style=\"justify-content:space-between; margin-top:6px\">\n        <div class=\"counter\" id=\"counter\">0 / 280</div>\n        <div class=\"muted\" id=\"limitNote\">Limit follows the shortest selected network</div>\n      </div>\n\n      <div id=\"imgPreview\" class=\"row\"></div>\n\n      <div id=\"schedPanel\" class=\"hidden\" style=\"margin-top:10px; padding:10px; border:1px solid #c9e2f0; border-radius:4px; background:#f7fbfe\">\n        <div class=\"muted\" style=\"margin-bottom:6px\">Schedule this post</div>\n        <div class=\"row\">\n          <button type=\"button\" class=\"ghost\" id=\"bufSchedBtn\" disabled>Push to Buffer schedule</button>\n        </div>\n        <div class=\"muted\" style=\"margin:10px 0 4px\">Or set a custom time and date</div>\n        <div class=\"row\">\n          <input type=\"datetime-local\" id=\"dueAt\" style=\"width:auto\">\n          <button type=\"button\" id=\"customConfirm\" disabled>Schedule at this time</button>\n        </div>\n      </div>\n\n      <div class=\"row\" style=\"margin-top:12px; justify-content:space-between\">\n        <div class=\"row\" style=\"gap:8px\">\n          <label class=\"filebtn\" for=\"imgFile\">+ Add images</label>\n          <input type=\"file\" id=\"imgFile\" accept=\"image/jpeg,image/png,image/gif,image/webp\" multiple hidden>\n          <span class=\"muted\" id=\"imgCount\">0 of 4 images</span>\n        </div>\n        <div class=\"row\" style=\"gap:8px\">\n          <button id=\"schedBtn\" class=\"ghost\" disabled>Schedule</button>\n          <button id=\"postBtn\" disabled>Post</button>\n        </div>\n      </div>\n      <div id=\"channelBox\" class=\"hidden\" style=\"margin-bottom:10px\">\n        <div class=\"row\" style=\"justify-content:space-between; margin-bottom:4px\">\n          <label style=\"margin:0\">Post to</label>\n          <div class=\"row\" style=\"gap:6px\">\n            <button type=\"button\" class=\"ghost\" id=\"selAll\">None</button>\n            <button type=\"button\" class=\"ghost\" id=\"reloadChannels\">Refresh</button>\n          </div>\n        </div>\n        <div id=\"channelList\" class=\"channels\"></div>\n      </div>\n\n      <div class=\"muted\" id=\"selCount\" style=\"margin-top:8px\">No accounts selected</div>\n      <div id=\"log\"></div>\n    </div>\n\n    <div class=\"box\" id=\"historyBox\">\n      <h2>Your tweets</h2>\n      <div id=\"history\"><div class=\"muted\">Nothing posted from this browser yet.</div></div>\n    </div>\n\n  </div>\n</div>\n\n<script>\n(() => {\n  // Character limits per network (approximate; check each network's current rules).\n  const LIMITS = {\n    twitter: 280, x: 280, bluesky: 300, threads: 500, mastodon: 500,\n    linkedin: 3000, instagram: 2200, facebook: 63206, pinterest: 500,\n    tiktok: 2200, googlebusiness: 1500, youtube: 5000\n  };\n  const DEFAULT_LIMIT = 280;\n\n  const $ = (id) => document.getElementById(id);\n  const KEY_STORE = \"chirp.bufferKey\";\n  const ORG_STORE = \"chirp.orgId\";\n  const HIST_STORE = \"chirp.history\";\n\n  let apiKey = localStorage.getItem(KEY_STORE) || \"\";\n  let orgId = localStorage.getItem(ORG_STORE) || \"\";\n  let channels = [];\n\n  const esc = (s) => String(s == null ? \"\" : s).replace(/[&<>\"']/g, c =>\n    ({ \"&\": \"&amp;\", \"<\": \"&lt;\", \">\": \"&gt;\", '\"': \"&quot;\", \"'\": \"&#39;\" }[c]));\n\n  function setLog(msg, isErr) {\n    const el = $(\"log\");\n    el.style.color = isErr ? \"#a1262c\" : \"#2d6b2d\";\n    el.textContent = msg || \"\";\n  }\n\n  // Calls our own Worker, which forwards the GraphQL body to Buffer with the key.\n  async function gql(query, variables) {\n    if (!apiKey) throw new Error(\"Link your Buffer account first.\");\n    const res = await fetch(\"/api/graphql\", {\n      method: \"POST\",\n      headers: { \"content-type\": \"application/json\", \"x-buffer-key\": apiKey },\n      body: JSON.stringify({ query, variables: variables || {} })\n    });\n    const data = await res.json().catch(() => ({}));\n    if (!res.ok) throw new Error(data.error || (\"Request failed (\" + res.status + \")\"));\n    if (data.errors && data.errors.length) throw new Error(data.errors[0].message);\n    return data.data;\n  }\n\n  function setLinked(on, name) {\n    $(\"linkBtn\").classList.toggle(\"hidden\", on);\n    $(\"apiKey\").classList.toggle(\"hidden\", on);\n    $(\"unlinkBtn\").classList.toggle(\"hidden\", !on);\n    $(\"channelBox\").classList.toggle(\"hidden\", !on);\n    $(\"status\").textContent = on ? \"Linked\" : \"Not linked\";\n    $(\"orgName\").textContent = on ? (name || \"Buffer account\") : \"Not linked\";\n    $(\"linkedBox\").querySelector(\".handle\").textContent =\n      on ? \"Connected to Buffer\" : \"Connect Buffer to get started\";\n  }\n\n  async function link() {\n    const key = $(\"apiKey\").value.trim();\n    if (!key) return setLog(\"Paste your Buffer API key first.\", true);\n    apiKey = key;\n    setLog(\"Checking key\u2026\");\n    try {\n      const data = await gql(\"query { account { organizations { id name } } }\");\n      const orgs = (data.account && data.account.organizations) || [];\n      if (!orgs.length) throw new Error(\"No Buffer organization found for this key.\");\n      orgId = orgs[0].id;\n      localStorage.setItem(KEY_STORE, apiKey);\n      localStorage.setItem(ORG_STORE, orgId);\n      $(\"apiKey\").value = \"\";\n      setLinked(true, orgs[0].name);\n      setLog(\"Linked.\");\n      await loadChannels();\n    } catch (e) {\n      apiKey = \"\";\n      setLog(e.message, true);\n    }\n  }\n\n  function unlink() {\n    apiKey = \"\"; orgId = \"\"; channels = [];\n    localStorage.removeItem(KEY_STORE);\n    localStorage.removeItem(ORG_STORE);\n    setLinked(false);\n    $(\"channelList\").innerHTML = \"\";\n    updateState();\n    setLog(\"Unlinked.\");\n  }\n\n  async function loadChannels() {\n    if (!orgId) return;\n    setLog(\"Loading accounts\u2026\");\n    try {\n      // Same shape as Buffer's documented example: channels(input: { organizationId })\n      const data = await gql(\n        `query Channels { channels(input: { organizationId: ${JSON.stringify(orgId)} }) { id service name displayName avatar isDisconnected } }`\n      );\n      channels = (data.channels || []).filter(c => !c.isDisconnected);\n      renderChannels();\n      setLog(channels.length ? \"\" : \"No connected accounts found in Buffer.\", !channels.length);\n    } catch (e) {\n      setLog(e.message, true);\n    }\n  }\n\n  function renderChannels() {\n    const list = $(\"channelList\");\n    if (!channels.length) { list.innerHTML = '<div class=\"muted\">No accounts.</div>'; return; }\n    list.innerHTML = channels.map(c => `\n      <label class=\"ch\">\n        <input type=\"checkbox\" data-id=\"${esc(c.id)}\" checked>\n        ${c.avatar ? `<img src=\"${esc(c.avatar)}\" alt=\"\">` : \"\"}\n        <span>${esc(c.displayName || c.name)}</span>\n        <span class=\"svc\">${esc(c.service)}</span>\n      </label>`).join(\"\");\n    list.querySelectorAll(\"input[type=checkbox]\").forEach(cb => cb.addEventListener(\"change\", updateState));\n    updateState();\n  }\n\n  function selectedChannels() {\n    const ids = [...document.querySelectorAll(\"#channelList input:checked\")].map(i => i.dataset.id);\n    return channels.filter(c => ids.includes(c.id));\n  }\n\n  function currentLimit() {\n    const sel = selectedChannels();\n    if (!sel.length) return DEFAULT_LIMIT;\n    return Math.min(...sel.map(c => LIMITS[String(c.service).toLowerCase()] || DEFAULT_LIMIT));\n  }\n\n  function updateState() {\n    const len = $(\"text\").value.length;\n    const limit = currentLimit();\n    const left = limit - len;\n    const counter = $(\"counter\");\n    counter.textContent = left + \" left\";\n    counter.className = \"counter\" + (left < 0 ? \" over\" : left < 20 ? \" warn\" : \"\");\n    const sel = selectedChannels();\n    $(\"selCount\").textContent = sel.length\n      ? sel.length + \" account\" + (sel.length > 1 ? \"s\" : \"\") + \" selected\"\n      : \"No accounts selected\";\n    const hasContent = $(\"text\").value.trim().length > 0 || images.length > 0;\n    const base = !!apiKey && sel.length > 0 && hasContent && left >= 0;\n    $(\"postBtn\").disabled = !base;\n    $(\"schedBtn\").disabled = !base;\n    $(\"bufSchedBtn\").disabled = !base;\n    $(\"customConfirm\").disabled = !(base && $(\"dueAt\").value);\n    $(\"imgCount\").textContent = images.length + \" of 4 images\";\n  }\n\n  // ---- Images: uploaded to our Worker, which stores them and returns a public URL ----\n  let images = []; // { url, name }\n\n  function renderImages() {\n    $(\"imgPreview\").innerHTML = images.map((img, i) => `\n      <div class=\"thumb\">\n        <img src=\"${esc(img.url)}\" alt=\"\">\n        <button type=\"button\" data-i=\"${i}\" title=\"Remove\">\u00d7</button>\n        <div class=\"nm\">${esc(img.name)}</div>\n      </div>`).join(\"\");\n    $(\"imgPreview\").querySelectorAll(\"button\").forEach(b => b.addEventListener(\"click\", () => {\n      images.splice(Number(b.dataset.i), 1);\n      renderImages();\n      updateState();\n    }));\n  }\n\n  async function onFilesChosen(e) {\n    const files = [...e.target.files];\n    e.target.value = \"\";\n    if (!apiKey) return setLog(\"Link your Buffer account first.\", true);\n    for (const f of files) {\n      if (images.length >= 4) { setLog(\"Up to 4 images per post.\", true); break; }\n      if (f.size > 8 * 1024 * 1024) { setLog(f.name + \" is over 8 MB.\", true); continue; }\n      setLog(\"Uploading \" + f.name + \"\u2026\");\n      try {\n        const res = await fetch(\"/api/upload\", {\n          method: \"POST\",\n          headers: { \"content-type\": f.type, \"x-buffer-key\": apiKey },\n          body: f\n        });\n        const data = await res.json().catch(() => ({}));\n        if (!res.ok) throw new Error(data.error || \"Upload failed\");\n        images.push({ url: data.url, name: f.name });\n        setLog(\"\");\n      } catch (err) {\n        setLog(f.name + \": \" + err.message, true);\n      }\n    }\n    renderImages();\n    updateState();\n  }\n\n  $(\"imgFile\").addEventListener(\"change\", onFilesChosen);\n\n  // Schedule opens the two options; the time field is prefilled one hour ahead.\n  $(\"schedBtn\").addEventListener(\"click\", () => {\n    const panel = $(\"schedPanel\");\n    panel.classList.toggle(\"hidden\");\n    if (!panel.classList.contains(\"hidden\") && !$(\"dueAt\").value) {\n      const d = new Date(Date.now() + 60 * 60 * 1000);\n      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());\n      $(\"dueAt\").value = d.toISOString().slice(0, 16);\n    }\n    updateState();\n  });\n\n  $(\"selAll\").addEventListener(\"click\", () => {\n    const boxes = [...document.querySelectorAll(\"#channelList input[type=checkbox]\")];\n    const allOn = boxes.length > 0 && boxes.every(b => b.checked);\n    boxes.forEach(b => { b.checked = !allOn; });\n    $(\"selAll\").textContent = allOn ? \"All\" : \"None\";\n    updateState();\n  });\n\n  const CREATE_POST = `\n    mutation CreatePost($input: CreatePostInput!) {\n      createPost(input: $input) {\n        __typename\n        ... on PostActionSuccess { post { id status } }\n        ... on MutationError { message }\n      }\n    }`;\n\n  // mode: \"post\" = Buffer's next open queue slot; \"schedule\" = exact time from the picker\n  async function post(mode) {\n    const sel = selectedChannels();\n    const text = $(\"text\").value.trim();\n    const scheduling = mode === \"schedule\";\n    if (!sel.length || (!text && !images.length)) return;\n    if (scheduling && !$(\"dueAt\").value) return setLog(\"Pick a time first.\", true);\n\n    $(\"postBtn\").disabled = true;\n    $(\"schedBtn\").disabled = true;\n    setLog(\"Sending to \" + sel.length + \" account\" + (sel.length > 1 ? \"s\" : \"\") + \"\u2026\");\n\n    // Check the time and build the shared payload once, before any request goes out.\n    let dueAtIso = null;\n    if (scheduling) {\n      const d = new Date($(\"dueAt\").value);\n      if (isNaN(d)) { setLog(\"That date and time is not valid.\", true); updateState(); return; }\n      dueAtIso = d.toISOString();\n    }\n    const assets = images.length ? images.map(img => ({ image: { url: img.url } })) : undefined;\n\n    // Send to every account at once; each account's outcome is recorded on its own.\n    const results = await Promise.all(sel.map(async (ch) => {\n      const name = ch.displayName || ch.name;\n      const input = { text, channelId: ch.id, schedulingType: \"automatic\", mode: \"shareNow\" };\n      if (assets) input.assets = assets;\n      if (dueAtIso) { input.mode = \"customScheduled\"; input.dueAt = dueAtIso; }\n      try {\n        const data = await gql(CREATE_POST, { input });\n        const r = data.createPost;\n        if (r.__typename === \"PostActionSuccess\") {\n          // Untick it so a retry after a partial failure does not post to it twice.\n          const box = document.querySelector(`#channelList input[data-id=\"${CSS.escape(ch.id)}\"]`);\n          if (box) box.checked = false;\n          return { name, service: ch.service, ok: true };\n        }\n        return { name, service: ch.service, ok: false, msg: r.message };\n      } catch (e) {\n        return { name, service: ch.service, ok: false, msg: e.message };\n      }\n    }));\n\n    saveHistory({ text, when: scheduling ? $(\"dueAt\").value : \"queue\", at: Date.now(), results });\n\n    const okCount = results.filter(r => r.ok).length;\n    setLog(okCount + \" of \" + results.length + \" accounts accepted the post.\" +\n      (okCount < results.length ? \" Check the failures below.\" : \"\"), okCount < results.length);\n    if (okCount === results.length) {\n      $(\"text\").value = \"\";\n      images = [];\n      renderImages();\n    }\n    renderHistory();\n    updateState();\n  }\n\n  function loadHistory() {\n    try { return JSON.parse(localStorage.getItem(HIST_STORE)) || []; } catch { return []; }\n  }\n  function saveHistory(entry) {\n    const h = loadHistory();\n    h.unshift(entry);\n    localStorage.setItem(HIST_STORE, JSON.stringify(h.slice(0, 50)));\n  }\n  function fmtTime(ts) {\n    return new Date(ts).toLocaleString([], { dateStyle: \"medium\", timeStyle: \"short\" });\n  }\n  function renderHistory() {\n    const h = loadHistory();\n    if (!h.length) {\n      $(\"history\").innerHTML = '<div class=\"muted\">Nothing posted from this browser yet.</div>';\n      return;\n    }\n    $(\"history\").innerHTML = h.map(e => `\n      <div class=\"tweet\">\n        <div class=\"av\">${esc((orgName() || \"C\").charAt(0).toUpperCase())}</div>\n        <div style=\"flex:1; min-width:0\">\n          <div><span class=\"who\">${esc(orgName() || \"You\")}</span>\n            <span class=\"meta\"> \u00b7 ${esc(fmtTime(e.at))}${e.when !== \"queue\" ? \" \u00b7 scheduled \" + esc(e.when) : \" \u00b7 queued\"}</span></div>\n          <div class=\"text\">${esc(e.text)}</div>\n          <div>${e.results.map(r => `<span class=\"tag ${r.ok ? \"ok\" : \"err\"}\" title=\"${esc(r.msg || \"\")}\">${esc(r.name)}${r.ok ? \"\" : \" \u2715\"}</span>`).join(\"\")}</div>\n        </div>\n      </div>`).join(\"\");\n  }\n  function orgName() {\n    return $(\"orgName\").textContent === \"Not linked\" ? \"\" : $(\"orgName\").textContent;\n  }\n\n  // Wire up\n  $(\"linkBtn\").addEventListener(\"click\", link);\n  $(\"unlinkBtn\").addEventListener(\"click\", unlink);\n  $(\"reloadChannels\").addEventListener(\"click\", loadChannels);\n  $(\"text\").addEventListener(\"input\", updateState);\n  $(\"dueAt\").addEventListener(\"input\", updateState);\n  $(\"postBtn\").addEventListener(\"click\", () => post(\"post\"));\n  $(\"bufSchedBtn\").addEventListener(\"click\", () => post(\"post\"));\n  $(\"customConfirm\").addEventListener(\"click\", () => post(\"schedule\"));\n\n  // Restore session\n  if (apiKey && orgId) {\n    setLinked(true, \"Buffer account\");\n    loadChannels();\n  } else {\n    setLinked(false);\n  }\n  renderHistory();\n  updateState();\n})();\n</script>\n</body>\n</html>\n";

const BUFFER_API = "https://api.buffer.com";
const MAX_BODY_BYTES = 64 * 1024;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/graphql") {
      return proxyToBuffer(request);
    }

    if (url.pathname === "/api/upload") {
      return uploadImage(request, env, url);
    }

    // Public, unguessable URLs that Buffer fetches when it publishes an image.
    if (url.pathname.startsWith("/media/")) {
      return serveMedia(request, env, url.pathname.slice("/media/".length));
    }

    // Everything else is the static page (public/index.html).
    return new Response(PAGE_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
  },
};

async function proxyToBuffer(request) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const key = request.headers.get("x-buffer-key") || "";
  if (!key || key.length > 500) {
    return json({ error: "Missing Buffer API key" }, 401);
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    return json({ error: "Request too large" }, 413);
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return json({ error: "Body must be JSON" }, 400);
  }
  if (!parsed || typeof parsed.query !== "string") {
    return json({ error: "Missing GraphQL query" }, 400);
  }

  let upstream;
  try {
    upstream = await fetch(BUFFER_API, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({ query: parsed.query, variables: parsed.variables || {} }),
    });
  } catch {
    return json({ error: "Could not reach Buffer" }, 502);
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

// One cheap Buffer call proves the key is real before we accept a file for storage.
async function isValidBufferKey(key) {
  if (!key || key.length > 500) return false;
  try {
    const res = await fetch(BUFFER_API, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: "query { account { organizations { id } } }" }),
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Array.isArray(data?.data?.account?.organizations) && data.data.account.organizations.length > 0;
  } catch {
    return false;
  }
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

async function uploadImage(request, env, url) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }
  if (!(await isValidBufferKey(request.headers.get("x-buffer-key") || ""))) {
    return json({ error: "Link your Buffer account first" }, 401);
  }

  const type = (request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const ext = IMAGE_TYPES[type];
  if (!ext) {
    return json({ error: "Only JPEG, PNG, GIF or WebP images" }, 415);
  }

  const length = Number(request.headers.get("content-length"));
  if (!Number.isFinite(length) || length <= 0) {
    return json({ error: "Missing content length" }, 411);
  }
  if (length > MAX_IMAGE_BYTES) {
    return json({ error: "Image is over 8 MB" }, 413);
  }

  const key = `${crypto.randomUUID()}.${ext}`;
  await env.IMAGES.put(key, request.body, {
    httpMetadata: { contentType: type },
  });
  // The declared length is only a promise; check what was actually stored.
  const stored = await env.IMAGES.head(key);
  if (!stored || stored.size > MAX_IMAGE_BYTES) {
    await env.IMAGES.delete(key);
    return json({ error: "Image is over 8 MB" }, 413);
  }

  return json({ url: `${url.origin}/media/${key}` }, 201);
}

async function serveMedia(request, env, key) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  // Keys are random UUIDs; reject anything else to keep the bucket private apart from these.
  if (!/^[0-9a-f-]{36}\.(jpg|png|gif|webp)$/.test(key)) {
    return new Response("Not found", { status: 404 });
  }
  const obj = await env.IMAGES.get(key);
  if (!obj) {
    return new Response("Not found", { status: 404 });
  }
  return new Response(request.method === "HEAD" ? null : obj.body, {
    headers: {
      "content-type": obj.httpMetadata?.contentType || "application/octet-stream",
      "cache-control": "public, max-age=86400",
    },
  });
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
