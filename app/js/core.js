/* Lekir · core: namespace, settings, storage, event bus, helpers.
   Semua modul lain bergantung pada fail ini. */
(function () {
  'use strict';
  const L = window.L = window.L || {};
  L.version = (window.LEKIR_BUILD && window.LEKIR_BUILD.version) || '1.1.0';
  L.build = (window.LEKIR_BUILD && window.LEKIR_BUILD.build) || 'dev';

  /* ---------- platform ---------- */
  L.native = window.AndroidBridge || null;          // APK
  L.electron = window.lekirDesktop || null;          // hub PC (desktop face)
  L.platform = L.native ? 'android' : L.electron ? 'desktop' : 'web';
  window.LekirNative = window.LekirNative || {};     // callbacks dari Java

  /* ---------- storage ---------- */
  L.store = {
    get(k, d) { try { const v = localStorage.getItem('lekir.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('lekir.' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('lekir.' + k); } catch (e) {} }
  };

  /* ---------- settings ---------- */
  const rid = () => Math.random().toString(36).slice(2, 10);
  L.DEFAULTS = {
    setupDone: false,
    userName: '', botName: 'Lekir', personality: 'campur',
    look: 'minimal',                       // minimal | hud | pixel
    lookByTime: false,                     // HUD siang, minimal malam
    eyeColor: '',                          // kosong = warna asal gaya
    lang: 'ms-MY',
    mainMode: 'live',                      // live | classic
    liveModel: 'gemini-2.5-flash-native-audio-preview-12-2025',
    liveVoice: 'Charon',
    persona: 'lekir',                      // lekir | british | tactical (gaya asli, bukan tiruan watak)
    personaBritishName: 'British', personaTacticalName: 'Taktikal',
    voiceEngine: 'lekir',                  // lekir = suara offline dalam APK | google = enjin TTS Android
    liveIdleSec: 25,
    audioRoute: 'auto',                    // earbud Bluetooth: auto = mic + suara di earbud bila bersambung | off
    earbudTap: true,                       // tap earbud = panggil / hentikan Lekir
    liveBargeIn: false,                    // false = mic ditutup masa Lekir bercakap (speaker phone: Gemini tak dengar suara Lekir sendiri)
    geminiKey: '', groqKey: '', claudeKey: '',
    geminiModel: 'gemini-2.5-flash', groqModel: 'llama-3.3-70b-versatile', claudeModel: 'claude-sonnet-5-5',
    useHubClaude: true,
    meetModel: 'base', meetRefine: true, meetLang: 'auto', meetSendToPc: true,
    micMode: 'wake',                       // wake | ptt | open
    wakeEngine: 'auto',                    // auto = offline (sherpa-onnx) jika ada dalam APK | google
    wakeSens: 'mid', wakeExtra: '', wakeCal: null,   // kepekaan & sebutan pemilik (dari "Ajar sebutan")
    followUp: true, speakTyped: true, rate: 1.0, pitch: 1.05, voiceURI: '',
    camera: true, gestures: true, mirror: false,
    city: 'Kuala Lumpur', lat: null, lon: null, cityLabel: '',
    prayerZone: '', prayerZoneManual: false, prayerBefore: 10, azan: true,
    idleSec: 45, nightSleep: true, oledShift: true, dimIdle: true,
    brief: true,
    translateFrom: 'ms', translateTo: 'zh',
    hub: { urls: [], fingerprint: '', token: '', name: '' },
    deviceId: 'ph-' + rid(), deviceName: 'Phone Lekir'
  };
  const saved = L.store.get('settings', {});
  L.S = Object.assign({}, L.DEFAULTS, saved);
  L.S.hub = Object.assign({}, L.DEFAULTS.hub, saved.hub || {});
  L.save = () => L.store.set('settings', L.S);
  if (!saved.deviceId) L.save();

  /* ---------- event bus ---------- */
  const handlers = {};
  L.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); };
  L.off = (ev, fn) => { if (handlers[ev]) handlers[ev] = handlers[ev].filter(f => f !== fn); };
  L.emit = (ev, ...a) => { (handlers[ev] || []).forEach(fn => { try { fn(...a); } catch (e) { console.error(ev, e); } }); };

  /* ---------- helpers ---------- */
  L.$ = id => document.getElementById(id);
  L.sleep = ms => new Promise(r => setTimeout(r, ms));
  L.rid = rid;
  L.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  L.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  L.normalize = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  L.lev = (a, b) => {
    const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
    for (let j = 1; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  };
  L.tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kuala_Lumpur'; } catch (e) { return 'Asia/Kuala_Lumpur'; } };
  L.fmtTime = (d) => d.toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', hour12: false });
  L.fmtTime12 = (d) => {
    const h = d.getHours(), m = d.getMinutes();
    const p = L.S && L.S.uiLang === 'en' ? (h < 12 ? 'am' : 'pm') : h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
    return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${p}`;
  };
  L.fmtDate = (d) => d.toLocaleDateString(L.S && L.S.uiLang === 'en' ? 'en-MY' : 'ms-MY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  L.fmtDur = (ms) => {
    const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60;
    return h ? `${h} ${L.S && L.S.uiLang === 'en' ? 'h' : 'j'} ${r} min` : `${r} min`;
  };
  L.b64FromBytes = (u8) => { let s = ''; const CH = 0x8000; for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); };
  L.bytesFromB64 = (b64) => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  L.online = () => navigator.onLine !== false;

  /* ---------- usage meter ---------- */
  /* tarikh TEMPATAN (YYYY-MM-DD). toISOString() ialah UTC: di Malaysia hari "bertukar" pukul 8 pagi */
  L.localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  L.usage = (kind, n = 1) => {
    const today = L.localDay();
    let u = L.store.get('usage', null);
    if (!u || u.date !== today) u = { date: today, live: 0, gemini: 0, groq: 0, claude: 0, search: 0 };
    u[kind] = (u[kind] || 0) + n;
    L.store.set('usage', u);
    L.emit('usage', u);
  };
  L.usageToday = () => {
    const u = L.store.get('usage', null), today = L.localDay();
    return (u && u.date === today) ? u : { date: today, live: 0, gemini: 0, groq: 0, claude: 0, search: 0 };
  };

  /* ---------- native callbacks plumbing ---------- */
  const pending = {};
  L.nativeCall = (method, args, timeoutMs = 30000) => new Promise((resolve, reject) => {
    if (!L.native || typeof L.native[method] !== 'function') return reject(new Error('native-missing'));
    const id = rid();
    pending[id] = { resolve, reject };
    setTimeout(() => { if (pending[id]) { delete pending[id]; reject(new Error('timeout')); } }, timeoutMs);
    try { L.native[method](id, ...args); } catch (e) { delete pending[id]; reject(e); }
  });
  window.LekirNative.onResult = (id, ok, payload) => {
    const p = pending[id]; if (!p) return; delete pending[id];
    let v = payload; try { v = JSON.parse(payload); } catch (e) {}
    ok ? p.resolve(v) : p.reject(new Error(typeof v === 'string' ? v : (v && v.error) || 'error'));
  };

  /* ---------- network: fetch, with native fallback for CORS ---------- */
  L.http = async (url, opts = {}) => {
    const method = opts.method || 'GET';
    const headers = opts.headers || {};
    const body = opts.body == null ? '' : (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body));
    /* log masa setiap panggilan rangkaian (tanpa query string: kunci API tidak direkod) */
    const t0 = Date.now(), what = method + ' ' + String(url).split('?')[0].replace(/^https?:\/\//, '').slice(0, 90);
    const note = (st) => { try { L.diag && L.diag.mark('http', `${what} → ${st} · ${((Date.now() - t0) / 1000).toFixed(1)} s`); } catch (e) {} };
    if (opts.native && L.native && L.native.http) {
      try {
        const r = await L.nativeCall('http', [method, url, JSON.stringify(headers), body], opts.timeout || 60000);
        note(r.status);
        return { ok: r.status >= 200 && r.status < 300, status: r.status, text: async () => r.body, json: async () => JSON.parse(r.body) };
      } catch (e) { note('gagal ' + e.message); throw e; }
    }
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), opts.timeout || 60000);
    try {
      const res = await fetch(url, { method, headers, body: method === 'GET' ? undefined : body, signal: ctl.signal });
      note(res.status);
      return res;
    } catch (e) { note('gagal ' + (e.name === 'AbortError' ? 'had masa' : e.message)); throw e; }
    finally { clearTimeout(to); }
  };
})();
