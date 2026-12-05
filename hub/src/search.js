/* Lekir Hub · carian web ringkas (DuckDuckGo HTML) untuk phone. */
'use strict';
const decode = s => String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
async function search(q, n = 6) {
  const res = await fetch('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(q), { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) LekirHub/1.0', 'accept-language': 'ms-MY,ms;q=0.9,en;q=0.8' } });
  const html = await res.text();
  const out = [];
  const re = /<a[^>]+class="result__a"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) && out.length < n) {
    let url = m[1];
    const u = url.match(/[?&]uddg=([^&]+)/); if (u) url = decodeURIComponent(u[1]);
    out.push({ title: decode(m[2]), snippet: decode(m[3]), url });
  }
  return out;
}
module.exports = { search };
