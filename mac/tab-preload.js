// Runs in every web tab (isolated from the page's own scripts).
const { contextBridge, ipcRenderer } = require('electron');

// Bruhza's own pages (bruhza://) get a small API; normal websites get nothing.
if (location.protocol === 'bruhza:') {
  contextBridge.exposeInMainWorld('bruhzaPage', {
    data: () => ipcRenderer.invoke('nt:data'),
    torStatus: () => ipcRenderer.invoke('tor:status'),
    go: (text) => ipcRenderer.send('nt:go', text),
    addDial: (d) => ipcRenderer.send('nt:addDial', d),
    removeDial: (i) => ipcRenderer.send('nt:removeDial', i)
  });
}

// Bruhza Passwords: offer to save on sign-in, fill when you focus a login field.
if (location.protocol === 'https:' || location.hostname === 'localhost') {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const pwFields = () => [...document.querySelectorAll('input[type=password]')].filter(visible);
  const userFieldFor = (pw) => {
    const scope = pw.form || document;
    const inputs = [...scope.querySelectorAll('input')].filter(i => /^(text|email|tel|)$/i.test(i.type) && visible(i));
    const before = inputs.filter(i => i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING);
    return before[before.length - 1] || inputs[0] || null;
  };
  const setValue = (el, v) => {
    if (!el || v == null) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };

  let offered = '';
  const capture = () => {
    const pw = pwFields().find(p => p.value);
    if (!pw) return;
    const user = userFieldFor(pw);
    const key = (user?.value || '') + '\n' + pw.value;
    if (key === offered) return;
    offered = key;
    ipcRenderer.send('pw:offer', { username: user?.value || '', password: pw.value });
  };
  document.addEventListener('submit', capture, true);
  document.addEventListener('click', (e) => {
    if (e.target?.closest?.('button, input[type=submit], [role=button]') && pwFields().some(p => p.value)) setTimeout(capture, 0);
  }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target?.type === 'password') capture(); }, true);

  let filled = false;
  document.addEventListener('focusin', async (e) => {
    const el = e.target;
    if (filled || !(el instanceof HTMLInputElement)) return;
    const pw = el.type === 'password' ? el : pwFields()[0];
    if (!pw || (el !== pw && el !== userFieldFor(pw))) return;
    const cred = await ipcRenderer.invoke('pw:fill');
    if (!cred) return;
    filled = true;
    const user = userFieldFor(pw);
    if (user && !user.value) setValue(user, cred.username);
    if (!pw.value) setValue(pw, cred.password);
  }, true);
}
