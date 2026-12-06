/* Lekir · masa: reminder, alarm, timer, Pomodoro, ingatan dan briefing pagi. */
(function () {
  'use strict';
  const L = window.L;
  let items = L.store.get('items', []);
  let facts = L.store.get('facts', []);
  let pomo = L.store.get('pomodoro', null);
  const firing = new Set();
  const saveItems = () => { L.store.set('items', items); L.emit('items', items); };
  const saveFacts = () => { L.store.set('facts', facts); L.emit('facts', facts); };

  /* ---------- masa: tafsir "YYYY-MM-DDTHH:MM", "in 10 min" ---------- */
  function parseAt(at, inMinutes) {
    if (inMinutes != null && !isNaN(inMinutes)) return Date.now() + Number(inMinutes) * 60000;
    if (!at) return null;
    if (typeof at === 'number') return at;
    const m = String(at).match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
    const hm = String(at).match(/^(\d{1,2}):(\d{2})$/);
    if (hm) { const d = new Date(); d.setHours(+hm[1], +hm[2], 0, 0); if (d.getTime() < Date.now() - 30000) d.setDate(d.getDate() + 1); return d.getTime(); }
    const t = Date.parse(at); return isNaN(t) ? null : t;
  }
  function nextRepeat(at, repeat) {
    const d = new Date(at);
    do {
      d.setDate(d.getDate() + (repeat === 'weekly' ? 7 : 1));
    } while ((repeat === 'weekdays' && (d.getDay() === 0 || d.getDay() === 6)) || (repeat === 'weekends' && d.getDay() > 0 && d.getDay() < 6));
    return d.getTime();
  }
  function nativeSchedule(it) {
    if (!L.native || !L.native.scheduleAlarm) return;
    try { L.native.scheduleAlarm(it.id, it.at, L.t(it.kind === 'reminder' ? 'Peringatan Lekir' : it.kind === 'timer' ? 'Timer Lekir' : 'Alarm Lekir'), it.text || '', it.kind !== 'reminder'); } catch (e) {}
  }
  function nativeCancel(id) { if (L.native && L.native.cancelAlarm) try { L.native.cancelAlarm(id); } catch (e) {} }

  const T = L.tasks = {
    items: () => items.slice().sort((a, b) => a.at - b.at),
    add(kind, { text, at, inMinutes, repeat }) {
      const when = parseAt(at, inMinutes);
      if (!when || when < Date.now() - 60000) return { ok: false, error: 'Masa tak faham atau dah lepas' };
      const it = { id: 'it-' + L.rid(), kind, at: when, text: (text || '').slice(0, 200), repeat: repeat || '', created: Date.now() };
      items.push(it); saveItems(); nativeSchedule(it);
      return { ok: true, id: it.id, at: new Date(when).toLocaleString('ms-MY'), when: L.fmtTime12(new Date(when)) };
    },
    cancel(what = 'all', text = '') {
      const q = L.normalize(text);
      const keep = [], gone = [];
      for (const it of items) {
        const match = (what === 'all' || it.kind === what) && (!q || L.normalize(it.text).includes(q));
        (match ? gone : keep).push(it);
      }
      gone.forEach(it => nativeCancel(it.id));
      items = keep; saveItems();
      if (what === 'all' || what === 'pomodoro') T.pomodoroStop(true);
      return { ok: true, cancelled: gone.length };
    },
    remove(id) { nativeCancel(id); items = items.filter(i => i.id !== id); saveItems(); },
    todayList() {
      const end = new Date(); end.setHours(23, 59, 59, 999);
      return T.items().filter(i => i.at <= end.getTime());
    },

    /* ---- Pomodoro ---- */
    pomodoro: () => pomo,
    pomodoroStart(work = 25, rest = 5, rounds = 4) {
      pomo = { phase: 'work', work, rest, rounds, round: 1, endsAt: Date.now() + work * 60000 };
      L.store.set('pomodoro', pomo); L.emit('pomodoro', pomo);
      if (L.link) L.link.send({ t: 'focus', op: 'start', minutes: work });
      return { ok: true, message: `Pomodoro mula: ${work} minit fokus` };
    },
    pomodoroStop(silent) {
      if (!pomo) return { ok: true };
      pomo = null; L.store.del('pomodoro'); L.emit('pomodoro', null);
      if (L.link) L.link.send({ t: 'focus', op: 'stop' });
      return { ok: true, message: silent ? '' : 'Pomodoro dihentikan' };
    },

    /* ---- ingatan ---- */
    facts: () => facts.slice(),
    remember(text, secret = false) {
      text = (text || '').trim(); if (!text) return { ok: false };
      const q = L.normalize(text);
      if (facts.some(f => L.normalize(f.text) === q)) return { ok: true, duplicate: true };
      facts.push({ id: 'f-' + L.rid(), text: text.slice(0, 300), secret: !!secret, at: Date.now() });
      saveFacts(); if (L.link) L.link.send({ t: 'memory', op: 'set', facts });
      return { ok: true };
    },
    /* padam SATU fakta: padanan tepat dahulu; padanan separa hanya jika tepat satu fakta sepadan
       (dulu "saya suka kopi" turut memadam "saya suka kopi tanpa gula", dan teks kosong memadam semua) */
    forget(text) {
      const q = L.normalize(text || '');
      if (q.length < 3) return { ok: false, error: 'Sebut fakta yang hendak dilupakan dengan lebih jelas.' };
      let hit = facts.filter(f => L.normalize(f.text) === q);
      if (!hit.length) {
        hit = facts.filter(f => { const n = L.normalize(f.text); return n.includes(q) || (n.length >= 6 && q.includes(n)); });
        if (hit.length > 1) return { ok: false, error: `Ada ${hit.length} fakta yang sepadan: ` + hit.slice(0, 5).map(f => f.secret ? '(rahsia)' : `"${f.text}"`).join(', ') + '. Sebut yang mana satu.' };
      }
      if (!hit.length) return { ok: false, error: 'Fakta itu tiada dalam ingatan.' };
      return T.forgetId(hit[0].id);
    },
    forgetId(id) {
      const before = facts.length; facts = facts.filter(f => f.id !== id);
      saveFacts(); if (L.link) L.link.send({ t: 'memory', op: 'set', facts });
      return { ok: true, removed: before - facts.length };
    },
    setFacts(list) { if (Array.isArray(list)) { facts = list; saveFacts(); } },
    promptFacts() { return facts.filter(f => !f.secret).map(f => '- ' + f.text).join('\n'); },
    /* soalan tentang ingatan rahsia dijawab di phone sahaja, tanpa AI */
    localSecretAnswer(question) {
      const qn = L.normalize(question);
      if (!/\b(saya|aku|my)\b/.test(qn)) return null;
      const words = qn.split(' ').filter(w => w.length > 3 && !['saya', 'apakah', 'berapa', 'dimana', 'mana'].includes(w));
      let best = null, score = 0;
      for (const f of facts.filter(f => f.secret)) {
        const fn = L.normalize(f.text); const s = words.filter(w => fn.includes(w)).length;
        if (s > score) { score = s; best = f; }
      }
      return score >= 1 ? best.text : null;
    },

    /* ---- briefing pagi ---- */
    briefIfNeeded() {
      if (!L.S.brief) return '';
      const now = new Date(); if (now.getHours() < 4) return '';
      const day = L.localDay(now);
      if (L.store.get('briefDay', '') === day) return '';
      L.store.set('briefDay', day);
      const parts = [];
      const h = now.getHours();
      const en = L.S.uiLang === 'en', nm = L.S.userName ? ' ' + L.S.userName : '';
      parts.push(en ? `Good ${h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${nm}!` : `${h < 12 ? 'Selamat pagi' : h < 15 ? 'Selamat tengah hari' : h < 19 ? 'Selamat petang' : 'Selamat malam'}${nm}!`);
      if (L.weather && L.weather.now) parts.push(en ? `Weather now: ${L.weather.now.temp}°C, ${L.t(L.weather.now.desc || '').toLowerCase()}.` : `Cuaca sekarang ${L.weather.now.short}.`);
      if (L.prayer) { const n = L.prayer.next(); if (n) parts.push(en ? `Next prayer: ${n.name} at ${L.fmtTime(new Date(n.at))}.` : `Solat seterusnya ${n.name} pukul ${L.fmtTime(new Date(n.at))}.`); }
      const today = T.todayList();
      if (today.length) parts.push((en ? `You have ${today.length} reminder${today.length > 1 ? 's' : ''} today: ` : `Hari ni ada ${today.length} peringatan: `) + today.slice(0, 3).map(i => `${i.text} ${en ? 'at' : 'pukul'} ${L.fmtTime(new Date(i.at))}`).join(', ') + '.');
      return parts.join(' ');
    }
  };

  /* ---------- penjadual ---------- */
  function fire(it) {
    if (firing.has(it.id)) return; firing.add(it.id);
    setTimeout(() => firing.delete(it.id), 70000);
    const late = Date.now() - it.at;
    /* berulang: kejar sehingga masa akan datang (dulu yang terlepas berbunyi berulang kali setiap 70 s) */
    if (it.repeat) { do { it.at = nextRepeat(it.at, it.repeat); } while (it.at <= Date.now()); saveItems(); nativeSchedule(it); }
    else { items = items.filter(i => i.id !== it.id); saveItems(); }
    if (late > 3 * 3600000) { L.emit('missed', it); return; }   // terlepas lebih 3 jam (phone mati): jangan bunyi lewat
    L.emit('fire', it);
  }
  setInterval(() => {
    const now = Date.now();
    items.filter(i => i.at <= now).forEach(fire);
    if (pomo && now >= pomo.endsAt) {
      if (pomo.phase === 'work') {
        if (pomo.round >= pomo.rounds) { L.emit('pomodoroEvent', 'done', pomo); T.pomodoroStop(true); }
        else { pomo.phase = 'rest'; pomo.endsAt = now + pomo.rest * 60000; L.emit('pomodoroEvent', 'rest', pomo); }
      } else { pomo.phase = 'work'; pomo.round++; pomo.endsAt = now + pomo.work * 60000; L.emit('pomodoroEvent', 'work', pomo); }
      if (pomo) { L.store.set('pomodoro', pomo); L.emit('pomodoro', pomo); }
    }
  }, 1000);
  window.LekirNative.onAlarm = (id) => { const it = items.find(i => i.id === id); if (it) fire(it); };
  /* jadual semula alarm native selepas app dibuka semula */
  setTimeout(() => items.forEach(nativeSchedule), 2000);
})();
