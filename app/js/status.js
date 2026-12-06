/* Lekir · bar status "bila sibuk" (apa yang sedang dibuat + masa + %) dan log diagnostik untuk cari punca lambat. */
(function () {
  'use strict';
  const L = window.L;

  /* ---------------- log diagnostik ---------------- */
  const log = [];
  /* log disimpan dalam phone setiap 20 s: jika app beku/dibuka semula, log sesi lepas masih ada */
  let prev = ''; try { prev = localStorage.getItem('lekir.diag.cur') || ''; if (prev) localStorage.setItem('lekir.diag.prev', prev); } catch (e) {}
  const persist = () => { try { localStorage.setItem('lekir.diag.cur', D.lines(400).join('\n')); } catch (e) {} };
  const D = L.diag = {
    mark(ev, data) {
      log.push([Date.now(), ev, data == null ? '' : (typeof data === 'string' ? data : JSON.stringify(data))]);
      if (log.length > 500) log.shift();
    },
    lines(n = 500) {
      const t = ts => { const d = new Date(ts); return d.toTimeString().slice(0, 8) + '.' + String(d.getMilliseconds()).padStart(3, '0'); };
      return log.slice(-n).map(([ts, ev, d]) => `${t(ts)} ${ev}${d ? ' ' + d : ''}`);
    },
    previous() { try { return localStorage.getItem('lekir.diag.prev') || ''; } catch (e) { return ''; } },
    persist: () => persist(),
    report() {
      const c = navigator.connection || {};
      let app = {}; try { app = L.native && L.native.appInfo ? JSON.parse(L.native.appInfo() || '{}') : {}; } catch (e) {}
      const head = [
        `Lekir ${L.version} · ${L.platform} · ${new Date().toString()}`,
        `Peranti: ${navigator.userAgent}`,
        app.model ? `Model: ${app.model} · Android ${app.android || ''}` : '',
        `Rangkaian: ${navigator.onLine ? 'online' : 'OFFLINE'}${c.effectiveType ? ` · ${c.effectiveType} · ${c.downlink} Mbps · rtt ${c.rtt} ms` : ''}`,
        `Mod: ${L.S.mainMode} · Live model: ${L.S.liveModel} · persona: ${L.S.persona} · suara mod biasa: ${L.S.voiceEngine} · AI: ${L.S.brain || ''}`,
        `Hub: ${L.link && L.link.connected ? 'bersambung' : 'tidak'}`,
        '--- log ---'
      ].filter(Boolean);
      return head.concat(D.lines()).join('\n');   // tiada kunci API: hanya peristiwa & masa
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
  D.mark('mula', `${L.version} ${net()}`);
  try { const c = L.native && L.native.lastCrash && L.native.lastCrash(); if (c) D.mark('DIBUKA SEMULA', 'sebab: ' + c); } catch (e) {}
  document.addEventListener('visibilitychange', persist);

  /* ---------------- ukuran prestasi (setiap 20 s) ----------------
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
  }, 20000);
})();
