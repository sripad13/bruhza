// Shows Tor's connection progress until the main process loads the real page.
const page = window.bruhzaPage;
async function poll() {
  const s = page && await page.torStatus();
  if (s) {
    document.getElementById('bar').style.width = `${s.progress}%`;
    const status = document.getElementById('status');
    if (s.error) {
      status.textContent = s.error.includes('brew')
        ? 'Tor isn\'t installed yet. Open Terminal, run "brew install tor", then open a new Tor tab.'
        : s.error;
      document.querySelector('.ring').style.display = 'none';
      return;
    }
    status.textContent = `Connecting to the Tor network… ${s.progress}%`;
  }
  setTimeout(poll, 500);
}
poll();
