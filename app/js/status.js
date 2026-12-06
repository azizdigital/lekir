/* Lekir · bar status "bila sibuk" (apa yang sedang dibuat + masa + %) dan log diagnostik untuk cari punca lambat. */
(function () {
  'use strict';
  const L = window.L;

  /* ---------------- log diagnostik ---------------- */
  /* log disimpan dalam phone dan KEKAL selepas Lekir ditutup / phone restart: 3 hari terakhir, semua sesi */
  const KEY = 'lekir.diag.hist', KEEP_MS = 3 * 86400000, MAX = 8000;
  let log = [];
  try { log = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(log)) log = []; } catch (e) { log = []; }
  try { localStorage.removeItem('lekir.diag.cur'); localStorage.removeItem('lekir.diag.prev'); } catch (e) {}   // format lama
  const cut = Date.now() - KEEP_MS; log = log.filter(x => Array.isArray(x) && x[0] >= cut).slice(-MAX);
  let sessionStart = log.length, saveTimer = 0;
  const persist = () => {
    clearTimeout(saveTimer); saveTimer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(log)); }
    catch (e) { log = log.slice(-Math.floor(log.length / 2)); sessionStart = Math.max(0, sessionStart - (log.length)); try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e2) {} }   // ruang penuh: buang separuh paling lama
  };
  const fmt = ts => { const d = new Date(ts); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, '0')}`; };
  const D = L.diag = {
    mark(ev, data) {
      log.push([Date.now(), ev, data == null ? '' : (typeof data === 'string' ? data : JSON.stringify(data))]);
      if (log.length > MAX) { log.shift(); sessionStart = Math.max(0, sessionStart - 1); }
      /* simpan setiap 15 s (log 3 hari besar; dulu setiap 3 s membebankan thread utama semasa Live). Ralat disimpan segera. */
      const urgent = /ralat|error|ranap|crash|gagal/i.test(ev);
      if (urgent && saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
      if (!saveTimer) saveTimer = setTimeout(persist, urgent ? 1000 : 15000);
    },
    /* all = semua 3 hari; jika tidak, sesi ini sahaja */
    lines(n = 500, all = false) {
      const src = all ? log : log.slice(sessionStart);
      return src.slice(-n).map(([ts, ev, d]) => `${fmt(ts)} ${ev}${d ? ' ' + d : ''}`);
    },
    count: () => log.length,
    persist: () => persist(),
    report(all = false) {
      const c = navigator.connection || {};
      let app = {}; try { app = L.native && L.native.appInfo ? JSON.parse(L.native.appInfo() || '{}') : {}; } catch (e) {}
      const head = [
        `Lekir ${L.version} · ${L.platform} · ${new Date().toString()}`,
        `Peranti: ${navigator.userAgent}`,
        app.model ? `Model: ${app.model} · Android ${app.android || ''}` : '',
        `Rangkaian: ${navigator.onLine ? 'online' : 'OFFLINE'}${c.effectiveType ? ` · ${c.effectiveType} · ${c.downlink} Mbps · rtt ${c.rtt} ms` : ''}`,
        `Mod: ${L.S.mainMode} · Live model: ${L.S.liveModel} · persona: ${L.S.persona} · suara mod biasa: ${L.S.voiceEngine} · AI: ${L.S.geminiKey ? 'Gemini ' + L.S.geminiModel : ''}${L.S.groqKey ? ' + Groq' : ''}${L.S.claudeKey ? ' + Claude' : ''}${L.S.useHubClaude ? ' + Claude (Hub)' : ''} · wake: ${L.stt && L.stt.wakeEngine ? L.stt.wakeEngine() : ''}`,
        `Hub: ${L.link && L.link.connected ? 'bersambung' : 'tidak'}`,
        '--- log ---'
      ].filter(Boolean);
      head.push(all ? `(3 hari terakhir: ${log.length} baris)` : '(sesi ini)');
      return head.concat(D.lines(all ? MAX : 1500, all)).join('\n');   // tiada kunci API: hanya peristiwa & masa
    }
  };

  /* ---------------- bar status ---------------- */
  const tasks = new Map();   // key -> { text, pct, t0, until, timer }
  let el = null, timer = 0;
  const B = L.busy = {
    set(key, text, opts = {}) {
      const o = tasks.get(key);
      tasks.set(key, { text, pct: opts.pct, t0: o && opts.keep !== false ? o.t0 : Date.now(), until: opts.ms ? Date.now() + opts.ms : 0, noTime: !!opts.noTime });
      render();
    },
    /* mesej sekejap (contoh "Gemini jawab dalam 1.8 s") */
    flash(key, text, ms = 2500) { B.set(key, text, { ms, noTime: true, keep: false }); },
    clear(key) { if (tasks.delete(key)) render(); },
    active: () => tasks.size > 0
  };
  function render() {
    if (!el) { el = document.getElementById('busyBar'); if (!el) return; }
    const now = Date.now();
    for (const [k, v] of tasks) if (v.until && now > v.until) tasks.delete(k);
    if (!tasks.size) { el.hidden = true; clearInterval(timer); timer = 0; return; }
    const list = [...tasks.values()], t = list[list.length - 1];
    const secs = (now - t.t0) / 1000;
    const time = !t.noTime && secs >= 1 ? ` · ${secs < 10 ? secs.toFixed(1) : Math.round(secs)} s` : '';
    el.hidden = false;
    el.querySelector('.bb-text').textContent = L.t(t.text) + (t.pct != null ? ` ${Math.round(t.pct)}%` : '') + time + (list.length > 1 ? `  (+${list.length - 1})` : '');
    const bar = el.querySelector('.bb-bar');
    bar.classList.toggle('indet', t.pct == null && !t.noTime);
    bar.style.width = t.pct != null ? Math.max(2, Math.min(100, t.pct)) + '%' : (t.noTime ? '0' : '');
    if (!timer) timer = setInterval(render, 200);
  }

  /* ---------------- internet ---------------- */
  const net = () => { const c = navigator.connection; return c && c.effectiveType ? `${c.effectiveType} ${c.downlink} Mbps rtt ${c.rtt} ms` : ''; };
  window.addEventListener('offline', () => { D.mark('internet', 'offline'); B.set('net', 'Tiada internet', { noTime: false }); });
  window.addEventListener('online', () => { D.mark('internet', 'online ' + net()); B.clear('net'); B.flash('net-ok', 'Internet kembali'); });
  if (navigator.connection && navigator.connection.addEventListener) navigator.connection.addEventListener('change', () => D.mark('rangkaian', net()));
  D.mark('=== Lekir dibuka ===', `${L.version} ${net()}`);
  try { const c = L.native && L.native.lastCrash && L.native.lastCrash(); if (c) D.mark('DIBUKA SEMULA', 'sebab: ' + c); } catch (e) {}
  /* ralat JavaScript yang tidak ditangkap: masuk log supaya "pelik tiba-tiba" ada jejak */
  let jsErrs = 0;
  window.addEventListener('error', (e) => { if (++jsErrs > 50) return; D.mark('ralat JS', `${(e.message || '').slice(0, 140)} @ ${(e.filename || '').split('/').pop()}:${e.lineno || ''}`); });
  window.addEventListener('unhandledrejection', (e) => { if (++jsErrs > 50) return; const r = e.reason; D.mark('ralat JS (janji)', String(r && (r.message || r.code) || r).slice(0, 140) + (r && r.stack ? ' @ ' + (String(r.stack).split('\n')[1] || '').trim().slice(0, 80) : '')); });
  document.addEventListener('visibilitychange', persist); window.addEventListener('pagehide', persist);

  /* ---------------- ukuran prestasi (setiap 60 s) ----------------
     fps   = bingkai sesaat sebenar (muka HUD);  lag = kelewatan maksimum JavaScript (ms);
     heap  = memori JavaScript;  RAM bebas / native / haba / suhu bateri dari Android */
  let frames = 0, lagMax = 0, last = performance.now();
  const raf = () => { frames++; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  setInterval(() => { const n = performance.now(), lag = n - last - 100; if (lag > lagMax) lagMax = lag; last = n; }, 100);
  let t0 = performance.now();
  setInterval(() => {
    const n = performance.now(), fps = Math.round(frames * 1000 / (n - t0)); frames = 0; t0 = n;
    const parts = [`fps ${fps}`, `lag maks ${Math.round(lagMax)} ms`];
    lagMax = 0;
    if (performance.memory) parts.push(`heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB`);
    try {
      const p = L.native && L.native.perfInfo ? JSON.parse(L.native.perfInfo() || '{}') : {};
      if (p.availMB != null) parts.push(`RAM bebas ${p.availMB}/${p.totalMB} MB${p.lowMem ? ' (RENDAH)' : ''}`, `native ${p.nativeMB} MB`);
      if (p.thermal != null) parts.push(`haba ${['normal', 'ringan', 'sederhana', 'TERUK', 'KRITIKAL', 'KECEMASAN', 'TUTUP'][p.thermal] || p.thermal}`);
      if (p.battTempC != null) parts.push(`bateri ${p.battTempC}°C${p.charging ? ' (cas)' : ''}`);
    } catch (e) {}
    const extra = [];
    if (L.S.camera || L.S.gestures) extra.push('kamera ' + (L.camera && L.camera.running && L.camera.running() ? 'hidup' : 'mati'));
    if (L.live && L.live.active && L.live.active()) extra.push('Live aktif');
    D.mark('prestasi', parts.concat(extra).join(' · '));
    persist();
  }, 60000);
})();
