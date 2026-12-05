/* Lekir · waktu solat (JAKIM melalui api.waktusolat.app) dan cuaca (Open-Meteo). */
(function () {
  'use strict';
  const L = window.L;
  const NAMES = { imsak: 'Imsak', fajr: 'Subuh', syuruk: 'Syuruk', dhuhr: 'Zohor', asr: 'Asar', maghrib: 'Maghrib', isha: 'Isyak' };
  const ORDER = ['imsak', 'fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const P = L.prayer = { zone: '', today: [], ready: false };

  async function geocode() {
    if (L.S.lat != null && L.S.lon != null) return;
    if (!L.S.city) return;
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=ms&name=${encodeURIComponent(L.S.city)}`).then(r => r.json());
    const p = r.results && r.results[0]; if (!p) throw new Error('city');
    L.S.lat = p.latitude; L.S.lon = p.longitude; L.S.cityLabel = [p.name, p.admin1].filter(Boolean).join(', '); L.save();
  }
  async function resolveZone() {
    if (L.S.prayerZone) return L.S.prayerZone;
    await geocode();
    if (L.S.lat == null) return '';
    const z = await fetch(`https://api.waktusolat.app/zones/${L.S.lat}/${L.S.lon}`).then(r => r.json());
    if (z && z.zone) { L.S.prayerZone = z.zone; L.save(); }
    return L.S.prayerZone;
  }
  async function month(zone, y, m) {
    const key = `prayer.${zone}.${y}-${m}`;
    const cached = L.store.get(key, null); if (cached) return cached;
    const d = await fetch(`https://api.waktusolat.app/v2/solat/${zone}?year=${y}&month=${m}`).then(r => r.json());
    if (!d || !Array.isArray(d.prayers)) throw new Error('prayer');
    L.store.set(key, d.prayers); return d.prayers;
  }
  P.load = async () => {
    try {
      const zone = await resolveZone(); if (!zone) return;
      P.zone = zone;
      const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
      const list = await month(zone, y, m);
      const day = list.find(p => p.day === now.getDate()); if (!day) return;
      P.today = ORDER.filter(k => day[k]).map(k => ({ key: k, name: (k === 'dhuhr' && now.getDay() === 5) ? 'Jumaat' : NAMES[k], at: day[k] * 1000 }));
      P.hijri = day.hijri || '';
      P.ready = true; L.emit('prayer', P.today);
      if (now.getDate() > 24) month(zone, m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1).catch(() => {});
    } catch (e) { console.warn('prayer', e); }
  };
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
    if (new Date().getDate() !== P.loadedDay) { P.loadedDay = new Date().getDate(); P.load(); }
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
      const d = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${L.S.lat}&longitude=${L.S.lon}&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=3&timezone=auto`).then(r => r.json());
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
