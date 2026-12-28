const u = new URLSearchParams(location.search).get('u') || '';
if (/^https?:\/\//.test(u)) document.getElementById('retry').href = u; else document.getElementById('retry').remove();
