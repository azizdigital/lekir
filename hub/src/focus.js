/* Lekir Hub · mod fokus. Bila Pomodoro berjalan di phone, hub perhati tetingkap aktif di PC.
   Kalau awak buka YouTube / media sosial / game, Lekir tegur (paling kerap sekali setiap 2 minit). */
'use strict';
class Focus {
  constructor(getCfg, notify) { this.getCfg = getCfg; this.notify = notify; this.until = 0; this.lastWarn = 0; this.typingSince = 0; this.lastTyping = false; }
  start(minutes) { this.until = Date.now() + Math.max(1, Math.min(180, +minutes || 25)) * 60000; this.lastWarn = 0; }
  stop() { this.until = 0; }
  get active() { return Date.now() < this.until; }
  /* dipanggil setiap kali monitor PowerShell lapor keadaan */
  onState(st, send) {
    const fg = st.fg || {};
    const hay = ` ${(fg.proc || '')} ${(fg.title || '')} `.toLowerCase();
    if (this.active && Date.now() - this.lastWarn > 120000) {
      /* perkataan pendek (contoh "x") mesti padan sebagai perkataan penuh; jika tidak "x" padan explorer, firefox, Excel… */
      const words = new Set(hay.split(/[^a-z0-9]+/).filter(Boolean));
      const hit = (this.getCfg().focus.distract || []).find(w => { const k = String(w || '').trim().toLowerCase(); return k && (k.length <= 3 ? words.has(k) : hay.includes(k)); });
      if (hit) { this.lastWarn = Date.now(); send({ t: 'focus', op: 'distracted', app: String(hit).trim(), title: (fg.title || '').slice(0, 80) }); }
    }
    /* menaip: input dalam 3 saat terakhir, berterusan */
    const typing = typeof st.idle === 'number' && st.idle < 3000;
    if (typing && !this.typingSince) this.typingSince = Date.now();
    if (!typing) this.typingSince = 0;
    const active = !!this.typingSince && Date.now() - this.typingSince > 6000;
    if (active !== this.lastTyping) { this.lastTyping = active; send({ t: 'typing', active }); }
  }
}
module.exports = { Focus };
