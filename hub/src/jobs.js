/* Lekir Hub · kerja berjadual. Contoh: "weekdays 08:00" -> "ringkaskan berita teknologi hari ini".
   Bila tiba masa, hub tanya Claude Code (atau Gemini/Groq) dan hantar jawapan ke Lekir. */
'use strict';
const crypto = require('crypto');

const DAYS = { sun: 0, ahad: 0, mon: 1, isnin: 1, tue: 2, selasa: 2, wed: 3, rabu: 3, thu: 4, khamis: 4, fri: 5, jumaat: 5, sat: 6, sabtu: 6 };

function parseWhen(when) {
  const s = String(when || '').toLowerCase().trim()
    .replace(/setiap hari|hari-hari|everyday|every day/, 'daily')
    .replace(/hari bekerja|hari kerja|weekday(s)?/, 'weekdays')
    .replace(/hujung minggu|weekend(s)?/, 'weekends')
    .replace(/setiap minggu|every week/, 'weekly');
  const t = s.match(/(\d{1,2})[:.](\d{2})\s*(am|pm|pagi|petang|malam)?/);
  if (!t) return null;
  let h = +t[1]; const m = +t[2];
  if ((t[3] === 'pm' || t[3] === 'petang' || t[3] === 'malam') && h < 12) h += 12;
  if ((t[3] === 'am' || t[3] === 'pagi' || t[3] === 'malam') && h === 12) h = 0;   // 12 malam / 12 pagi = tengah malam
  if (h > 23 || m > 59) return null;
  const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const once = s.match(/(\d{4}-\d{2}-\d{2})/);
  if (once) return { kind: 'once', date: once[1], time };
  if (/weekdays/.test(s)) return { kind: 'days', days: [1, 2, 3, 4, 5], time };
  if (/weekends/.test(s)) return { kind: 'days', days: [0, 6], time };
  const named = Object.keys(DAYS).filter(d => new RegExp('\\b' + d).test(s));
  if (named.length) return { kind: 'days', days: [...new Set(named.map(d => DAYS[d]))], time };
  return { kind: 'days', days: [0, 1, 2, 3, 4, 5, 6], time };
}

function describe(p) {
  if (!p) return '?';
  if (p.kind === 'once') return `${p.date} ${p.time}`;
  const names = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
  if (p.days.length === 7) return `Setiap hari ${p.time}`;
  if (p.days.join() === '1,2,3,4,5') return `Hari bekerja ${p.time}`;
  if (p.days.join() === '0,6') return `Hujung minggu ${p.time}`;
  return `${p.days.map(d => names[d]).join(', ')} ${p.time}`;
}

class Jobs {
  constructor(cfgApi, runner, log) { this.cfgApi = cfgApi; this.runner = runner; this.log = log || (() => {}); this.timer = 0; this.running = new Set(); }
  list() { return this.cfgApi.get().jobs || []; }
  add({ when, prompt, deliver = 'say' }) {
    const p = parseWhen(when);
    if (!p) throw new Error('Masa tidak difahami. Contoh: "daily 08:00", "weekdays 7:30", "jumaat 21:00", "2026-12-31 20:00"');
    if (!prompt || String(prompt).trim().length < 3) throw new Error('Apa yang perlu dibuat?');
    const job = { id: crypto.randomBytes(4).toString('hex'), when: String(when), plan: p, label: describe(p), prompt: String(prompt).slice(0, 2000), deliver, enabled: true, lastRun: '', lastResult: '' };
    const cfg = this.cfgApi.get(); cfg.jobs = (cfg.jobs || []).concat(job); this.cfgApi.save();
    this.log(`Kerja berjadual ditambah: ${job.label} · ${job.prompt.slice(0, 60)}`);
    return job;
  }
  remove(id) { const cfg = this.cfgApi.get(); cfg.jobs = (cfg.jobs || []).filter(j => j.id !== id); this.cfgApi.save(); }
  toggle(id, on) { const j = this.list().find(x => x.id === id); if (j) { j.enabled = on; this.cfgApi.save(); } }
  start() { clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 20000); this.tick(); }
  stop() { clearInterval(this.timer); }
  tick() {
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    for (const j of this.list()) {
      if (!j.enabled || !j.plan || j.plan.time !== hm) continue;
      const key = date + ' ' + hm;
      if (j.lastRun === key || this.running.has(j.id)) continue;
      if (j.plan.kind === 'once' && j.plan.date !== date) continue;
      if (j.plan.kind === 'days' && !j.plan.days.includes(now.getDay())) continue;
      j.lastRun = key; this.cfgApi.save();
      this.runNow(j.id);
    }
  }
  async runNow(id) {
    const j = this.list().find(x => x.id === id); if (!j || this.running.has(id)) return;
    this.running.add(id);
    try {
      const r = await this.runner(j);
      j.lastResult = String(r || '').slice(0, 2000);
      if (j.plan.kind === 'once') j.enabled = false;
      this.cfgApi.save();
    } catch (e) { j.lastResult = 'Ralat: ' + e.message; this.cfgApi.save(); this.log('Kerja gagal: ' + e.message); }
    finally { this.running.delete(id); }
  }
}
module.exports = { Jobs, parseWhen, describe };
