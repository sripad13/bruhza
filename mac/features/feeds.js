// Bruhza Feeds: a small RSS/Atom reader (Vivaldi-style).
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#'
    ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
    : (ENT[e.toLowerCase()] ?? m))
  .trim();
const tag = (s, n) => {
  const m = s.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
  return m ? decode(m[1]) : '';
};

function parseFeed(xml, feedUrl) {
  const head = xml.split(/<(?:item|entry)[\s>]/i)[0];
  const title = tag(head, 'title') || new URL(feedUrl).hostname;
  const items = [];
  for (const b of xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || []) {
    let link = (b.match(/<link[^>]*rel=["']alternate["'][^>]*href=["']([^"']+)["']/i) || b.match(/<link[^>]*href=["']([^"']+)["']/i) || [])[1] || tag(b, 'link') || tag(b, 'guid');
    try { link = new URL(link, feedUrl).toString(); } catch { continue; }
    const date = Date.parse(tag(b, 'pubDate') || tag(b, 'updated') || tag(b, 'published') || tag(b, 'dc:date')) || 0;
    items.push({ title: tag(b, 'title') || link, link, date });
  }
  return { title, items: items.slice(0, 50) };
}

/** Finds the feed link in a web page's HTML. */
function discover(html, pageUrl) {
  const m = html.match(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/i);
  if (!m) return null;
  const href = (m[0].match(/href=["']([^"']+)["']/i) || [])[1];
  try { return href ? new URL(href, pageUrl).toString() : null; } catch { return null; }
}

module.exports = { parseFeed, discover };
