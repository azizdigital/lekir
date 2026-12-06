/* Lekir · waktu solat (JAKIM melalui api.waktusolat.app) dan cuaca (Open-Meteo). */
(function () {
  'use strict';
  const L = window.L;
  const NAMES = { imsak: 'Imsak', fajr: 'Subuh', syuruk: 'Syuruk', dhuhr: 'Zohor', asr: 'Asar', maghrib: 'Maghrib', isha: 'Isyak' };
  const ORDER = ['imsak', 'fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const P = L.prayer = { zone: '', today: [], ready: false, status: 'loading' };   // loading | nocity | offline | ready
  /* Dalam APK, ambil melalui Java (tiada sekatan CORS WebView) dengan had masa; jangan tergantung selama-lamanya. */
  const getJSON = async url => { const r = await L.http(url, { native: !!(L.native && L.native.http), timeout: 15000 }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };

  async function geocode() {
    if (L.S.lat != null && L.S.lon != null) return;
    if (!L.S.city) return;
    const r = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=ms&name=${encodeURIComponent(L.S.city)}`);
    const p = r.results && r.results[0]; if (!p) throw new Error('city');
    L.S.lat = p.latitude; L.S.lon = p.longitude; L.S.cityLabel = [p.name, p.admin1].filter(Boolean).join(', '); L.save();
  }
  async function resolveZone() {
    if (L.S.prayerZone) return L.S.prayerZone;
    await geocode();
    if (L.S.lat == null) return '';
    /* koordinat bandar kadang-kadang jatuh di laut (contoh Kemaman) dan pelayan balas ralat 500:
       cuba titik berdekatan ke arah darat (barat) sebelum mengalah */
    const lat = +L.S.lat, lon = +L.S.lon, tries = [[0, 0], [0, -0.03], [0, -0.06], [0.03, -0.05], [-0.03, -0.05], [0, -0.12], [0.06, -0.1], [-0.06, -0.1]];
    for (const [dy, dx] of tries) {
      try {
        const z = await getJSON(`https://api.waktusolat.app/zones/${(lat + dy).toFixed(4)}/${(lon + dx).toFixed(4)}`);
        if (z && z.zone) { L.S.prayerZone = z.zone; L.save(); L.diag && L.diag.mark('zon solat', `${z.zone} ${z.district || ''}`); break; }
      } catch (e) { if (!/HTTP 5|HTTP 4/.test(e.message)) throw e; }   // tiada internet: berhenti, cuba lagi kemudian
    }
    return L.S.prayerZone;
  }
  async function month(zone, y, m) {
    const key = `prayer.${zone}.${y}-${m}`;
    const cached = L.store.get(key, null); if (cached) return cached;
    const d = await getJSON(`https://api.waktusolat.app/v2/solat/${zone}?year=${y}&month=${m}`);
    if (!d || !Array.isArray(d.prayers)) throw new Error('prayer');
    L.store.set(key, d.prayers); return d.prayers;
  }
  let loading = null, retryTimer = 0, retryMs = 30000;
  P.load = () => loading || (loading = load().finally(() => { loading = null; }));
  async function load() {
    clearTimeout(retryTimer);
    try {
      const zone = await resolveZone();
      if (!zone) { P.status = (L.S.city || L.S.lat != null) ? 'offline' : 'nocity'; L.emit('prayer', P.today); if (P.status === 'offline') throw new Error('zone'); return; }
      P.zone = zone;
      const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
      const list = await month(zone, y, m);
      const day = list.find(p => p.day === now.getDate()); if (!day) return;
      P.today = ORDER.filter(k => day[k]).map(k => ({ key: k, name: (k === 'dhuhr' && now.getDay() === 5) ? 'Jumaat' : NAMES[k], at: day[k] * 1000 }));
      P.hijri = day.hijri || '';
      P.ready = true; P.status = 'ready'; retryMs = 30000; P.loadedDay = now.getDate(); L.emit('prayer', P.today);
      if (now.getDate() > 24) month(zone, m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1).catch(() => {});
    } catch (e) {
      console.warn('prayer', e);
      if (!P.ready) { P.status = P.status === 'nocity' ? 'nocity' : 'offline'; L.emit('prayer', P.today); }
      /* cuba lagi: 30 s, 1 min, 2 min ... paling lama 10 min */
      retryTimer = setTimeout(P.load, retryMs); retryMs = Math.min(retryMs * 2, 600000);
    }
  }
  window.addEventListener('online', () => { if (!P.ready) { retryMs = 30000; P.load(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !P.ready) P.load(); });
  P.next = () => {
    const now = Date.now();
    return P.today.find(p => p.at > now && p.key !== 'imsak' && p.key !== 'syuruk') || null;
  };
  P.current = () => {
    const now = Date.now(); let c = null;
    for (const p of P.today) if (p.at <= now && p.key !== 'imsak' && p.key !== 'syuruk') c = p;
    return c;
  };
  P.summary = () => P.today.filter(p => p.key !== 'imsak').map(p => `${p.name} ${L.fmtTime(new Date(p.at))}`).join(', ');

  /* peringatan sebelum waktu + bila masuk waktu */
  setInterval(() => {
    if (!P.ready) return;
    const now = Date.now(), day = new Date().toISOString().slice(0, 10);
    const fired = L.store.get('prayerFired', {}); if (fired.day !== day) { fired.day = day; fired.k = []; }
    for (const p of P.today) {
      if (p.key === 'imsak' || p.key === 'syuruk') continue;
      const before = p.at - L.S.prayerBefore * 60000;
      const kb = p.key + '-b', ka = p.key + '-a';
      if (L.S.prayerBefore > 0 && now >= before && now < p.at && !fired.k.includes(kb)) { fired.k.push(kb); L.emit('prayerSoon', p); }
      if (now >= p.at && now < p.at + 10 * 60000 && !fired.k.includes(ka)) { fired.k.push(ka); L.emit('prayerTime', p); }
    }
    L.store.set('prayerFired', fired);
    if (new Date().getDate() !== P.loadedDay) { P.loadedDay = new Date().getDate(); P.ready = false; P.load(); }
  }, 15000);
  P.loadedDay = new Date().getDate();

  /* ---------------- cuaca ---------------- */
  const WMO = c => c === 0 ? ['Cerah', 'sun'] : c <= 2 ? ['Cerah berawan', 'cloud-sun'] : c === 3 ? ['Mendung', 'cloud'] : c <= 48 ? ['Berkabus', 'fog']
    : c <= 57 ? ['Gerimis', 'drizzle'] : c <= 67 ? ['Hujan', 'rain'] : c <= 77 ? ['Salji', 'snow'] : c <= 82 ? ['Hujan lebat', 'rain'] : ['Ribut petir', 'storm'];
  const W = L.weather = { now: null, at: 0 };
  W.load = async (force) => {
    if (!force && Date.now() - W.at < 20 * 60000) return;
    W.at = Date.now();
    try {
      await geocode(); if (L.S.lat == null) return;
      const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${L.S.lat}&longitude=${L.S.lon}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=3&timezone=auto`);
      const c = d.current, dl = d.daily, [desc, icon] = WMO(c.weather_code);
      W.now = {
        temp: Math.round(c.temperature_2m), desc, icon, humidity: c.relative_humidity_2m, wind: Math.round(c.wind_speed_10m),
        min: Math.round(dl.temperature_2m_min[0]), max: Math.round(dl.temperature_2m_max[0]), rain: dl.precipitation_probability_max[0],
        tomorrow: { desc: WMO(dl.weather_code[1])[0], rain: dl.precipitation_probability_max[1], min: Math.round(dl.temperature_2m_min[1]), max: Math.round(dl.temperature_2m_max[1]) },
        place: L.S.cityLabel || L.S.city
      };
      W.now.short = `${W.now.temp}°C, ${desc.toLowerCase()}`;
      W.now.prompt = `${W.now.temp}°C ${desc}, humidity ${W.now.humidity}%, today ${W.now.min}-${W.now.max}°C rain chance ${W.now.rain}%; tomorrow ${W.now.tomorrow.desc} ${W.now.tomorrow.min}-${W.now.tomorrow.max}°C rain ${W.now.tomorrow.rain}%`;
      L.store.set('weatherCache', W.now);
      L.emit('weather', W.now);
    } catch (e) { W.at = Date.now() - 18 * 60000; W.now = W.now || L.store.get('weatherCache', null); }
  };
  W.now = L.store.get('weatherCache', null);
  setInterval(() => W.load(false), 60000);
})();
