/* Lekir · waktu solat: UTAMA tanpa internet (data JAKIM tersimpan atau kiraan kaedah JAKIM);
   internet hanya bila diarah ("kemas kini waktu solat JAKIM"). Cuaca (Open-Meteo). */
(function () {
  'use strict';
  const L = window.L;
  const NAMES = { imsak: 'Imsak', fajr: 'Subuh', syuruk: 'Syuruk', dhuhr: 'Zohor', asr: 'Asar', maghrib: 'Maghrib', isha: 'Isyak' };
  const ORDER = ['imsak', 'fajr', 'syuruk', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const P = L.prayer = { zone: '', today: [], ready: false, status: 'loading' };   // loading | nocity | ready
  /* Dalam APK, ambil melalui Java (tiada sekatan CORS WebView) dengan had masa; jangan tergantung selama-lamanya. */
  const getJSON = async url => { const r = await L.http(url, { native: !!(L.native && L.native.http), timeout: 15000 }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };

  async function geocode() {
    if (L.S.lat != null && L.S.lon != null) return;
    if (!L.S.city) return;
    const r = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=ms&name=${encodeURIComponent(L.S.city)}`);
    const p = r.results && r.results[0]; if (!p) throw new Error('city');
    L.S.lat = p.latitude; L.S.lon = p.longitude; L.S.cityLabel = [p.name, p.admin1].filter(Boolean).join(', '); L.save();
  }
  /* koordinat untuk kiraan dalam peranti: bandar (jika ada) atau titik wakil zon JAKIM */
  P.coords = () => {
    if (L.S.lat != null && L.S.lon != null && !L.S.prayerZoneManual) return { lat: +L.S.lat, lon: +L.S.lon, label: L.S.cityLabel || L.S.city || '' };
    const z = L.solatKira && L.solatKira.zon(L.S.prayerZone);
    if (z) return { lat: z[3], lon: z[4], label: z[2] };
    if (L.S.lat != null && L.S.lon != null) return { lat: +L.S.lat, lon: +L.S.lon, label: L.S.cityLabel || L.S.city || '' };
    return null;
  };
  /* kiraan dalam peranti ikut kaedah JAKIM (beza 1 hingga 2 minit) */
  function calcToday() {
    const c = P.coords(); if (!c || !L.solatKira) return false;
    const now = new Date(), o = L.solatKira.kira(now, c.lat, c.lon);
    const MAP = { imsak: 'imsak', fajr: 'subuh', syuruk: 'syuruk', dhuhr: 'zohor', asr: 'asar', maghrib: 'maghrib', isha: 'isyak' };
    P.today = ORDER.map(k => ({ key: k, name: (k === 'dhuhr' && now.getDay() === 5) ? 'Jumaat' : NAMES[k], at: o[MAP[k]].getTime() }));
    P.zone = L.S.prayerZone || ''; P.hijri = ''; P.source = 'kira';
    P.ready = true; P.status = 'ready'; P.loadedDay = now.getDate();
    L.emit('prayer', P.today);
    return true;
  }

  /* ---------- zon tanpa internet: padankan nama bandar dengan senarai daerah zon JAKIM ---------- */
  function zoneFromCity() {
    const Z = L.solatKira && L.solatKira.ZON; if (!Z) return '';
    const city = String(L.S.cityLabel || L.S.city || '').toLowerCase().split(',')[0].trim();
    if (!city) return '';
    const hit = Z.find(z => z[2].toLowerCase().split(/,\s*/).some(d => d.replace(/^(bandar|kota)\s+/, '') === city.replace(/^(bandar|kota)\s+/, '')))
      || Z.find(z => z[2].toLowerCase().includes(city));
    if (hit) return hit[0];
    if (L.S.lat != null && L.S.lon != null) return L.solatKira.zonTerdekat(+L.S.lat, +L.S.lon)[0];
    return '';
  }

  /* data JAKIM tersimpan (dimuat bila diarah) untuk zon & bulan ini */
  const cached = (zone, y, m) => zone ? L.store.get(`prayer.${zone}.${y}-${m}`, null) : null;

  /* ---------- UTAMA: tanpa internet. Data JAKIM tersimpan jika ada, jika tidak kiraan kaedah JAKIM ---------- */
  let loading = null;
  P.load = () => loading || (loading = Promise.resolve().then(load).finally(() => { loading = null; }));
  function load() {
    if (!L.S.prayerZone || (!L.S.prayerZoneManual && L.S.prayerZoneCity !== (L.S.city || ''))) {
      const z = zoneFromCity(); if (z) { L.S.prayerZone = z; L.S.prayerZoneCity = L.S.city || ''; L.save(); }
    }
    const zone = L.S.prayerZone, now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
    P.zone = zone;
    const list = cached(zone, y, m), day = list && list.find(p => p.day === now.getDate());
    if (day) {
      P.today = ORDER.filter(k => day[k]).map(k => ({ key: k, name: (k === 'dhuhr' && now.getDay() === 5) ? 'Jumaat' : NAMES[k], at: day[k] * 1000 }));
      P.hijri = day.hijri || ''; P.source = 'jakim';
      P.ready = true; P.status = 'ready'; P.loadedDay = now.getDate(); L.emit('prayer', P.today);
      return true;
    }
    if (calcToday()) return true;
    P.ready = false; P.status = 'nocity'; L.emit('prayer', P.today);
    return false;
  }

  /* ---------- internet HANYA bila diarah: "Lekir, kemas kini waktu solat JAKIM" ---------- */
  async function resolveZoneOnline() {
    if (L.S.prayerZoneManual && L.S.prayerZone) return L.S.prayerZone;
    await geocode();
    if (L.S.lat == null) return L.S.prayerZone || '';
    /* koordinat bandar kadang-kadang jatuh di laut (contoh Kemaman): cuba titik berdekatan ke arah darat */
    const lat = +L.S.lat, lon = +L.S.lon, tries = [[0, 0], [0, -0.03], [0, -0.06], [0.03, -0.05], [-0.03, -0.05], [0, -0.12], [0.06, -0.1], [-0.06, -0.1]];
    for (const [dy, dx] of tries) {
      try {
        const z = await getJSON(`https://api.waktusolat.app/zones/${(lat + dy).toFixed(4)}/${(lon + dx).toFixed(4)}`);
        if (z && z.zone) { L.S.prayerZone = z.zone; L.S.prayerZoneCity = L.S.city || ''; L.save(); L.diag && L.diag.mark('zon solat', `${z.zone} ${z.district || ''}`); break; }
      } catch (e) { if (!/HTTP 5|HTTP 4/.test(e.message)) throw e; }
    }
    return L.S.prayerZone;
  }
  async function fetchMonth(zone, y, m) {
    const d = await getJSON(`https://api.waktusolat.app/v2/solat/${zone}?year=${y}&month=${m}`);
    if (!d || !Array.isArray(d.prayers) || d.prayers.length < 28) throw new Error('data JAKIM tidak lengkap');
    L.store.set(`prayer.${zone}.${y}-${m}`, d.prayers); return d.prayers;
  }
  /* pulangkan ayat untuk diucap */
  P.updateOnline = async () => {
    L.busy && L.busy.set('solat', 'Muat waktu solat JAKIM…');
    try {
      const zone = await resolveZoneOnline();
      if (!zone) return 'Saya tak dapat tentukan zon JAKIM. Pilih zon di Settings dulu.';
      const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1;
      await fetchMonth(zone, y, m);
      let extra = '';
      if (now.getDate() > 20) { try { await fetchMonth(zone, m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1); extra = ' dan bulan depan'; } catch (e) {} }
      P.ready = false; load();
      return `Siap. Waktu solat rasmi JAKIM zon ${zone} untuk bulan ini${extra} dah disimpan dalam phone.`;
    } catch (e) {
      L.diag && L.diag.mark('solat', 'muat JAKIM gagal: ' + e.message);
      return 'Tak dapat muat data JAKIM sekarang. Saya teruskan guna kiraan dalam phone.';
    } finally { L.busy && L.busy.clear('solat'); }
  };
  P.next = () => {
    const now = Date.now();
    return P.today.find(p => p.at > now && p.key !== 'imsak' && p.key !== 'syuruk') || null;
  };
  /* waktu fardu semasa; syuruk hingga zohor = tiada */
  P.current = () => {
    const now = Date.now(); let c = null;
    for (const p of P.today) if (p.at <= now && p.key !== 'imsak') c = p;
    return c && c.key === 'syuruk' ? null : c;
  };
  /* ---------------- arah kiblat (kompas phone) ---------------- */
  const Q = L.qibla = {
    info() {
      const c = P.coords(); if (!c || !L.solatKira) return null;
      const deg = L.solatKira.arahKiblat(c.lat, c.lon);
      return { deg, dir: L.solatKira.arahNama(deg), km: Math.round(L.solatKira.jarakKm(c.lat, c.lon)), place: c.label };
    },
    text() {
      const q = Q.info(); if (!q) return 'Saya perlukan bandar awak dulu. Tetapkan di Settings.';
      return `Arah kiblat${q.place ? ' dari ' + q.place.split(',')[0] : ''}: ${q.deg.toFixed(0)} darjah dari utara, ke arah ${q.dir}. Jarak ke Kaabah ${q.km.toLocaleString('ms-MY')} kilometer.`;
    },
    open() {
      const q = Q.info(), v = L.$('qiblaView');
      if (!L.$('qiblaTicks').childNodes.length) {
        let t = ''; for (let i = 0; i < 72; i++) { const big = i % 18 === 0, mid = i % 2 === 0; t += `<line x1="0" y1="-118" x2="0" y2="${-118 + (big ? 14 : mid ? 8 : 5)}" transform="rotate(${i * 5})" stroke-opacity="${big ? .9 : .35}" stroke-width="${big ? 2.4 : 1.2}"/>`; }
        L.$('qiblaTicks').innerHTML = t;
      }
      v.hidden = false;
      if (!q) { L.$('qiblaDeg').textContent = '—'; L.$('qiblaWhere').textContent = L.t('Tetapkan bandar di Settings'); return; }
      L.$('qiblaDeg').textContent = q.deg.toFixed(1) + '°';
      L.$('qiblaWhere').textContent = L.t(`${q.dir} · ${q.km.toLocaleString('ms-MY')} km ke Kaabah`) + (q.place ? ' · ' + q.place : '');
      L.$('qiblaNeedle').setAttribute('transform', `rotate(${q.deg})`); L.$('qiblaDial').removeAttribute('transform');
      L.$('qiblaNote').textContent = L.t('Letak phone rata. Jauhkan dari besi/magnet. Jika jarum tak bergerak, halakan huruf U ke utara.');
      heading = null; window.addEventListener('deviceorientationabsolute', onOri, true);
      setTimeout(() => { if (heading == null && !v.hidden) L.$('qiblaNote').textContent = L.t('Kompas tidak dikesan. Halakan huruf U ke utara dengan kompas biasa; jarum hijau menunjukkan kiblat.'); }, 3500);
    },
    close() { L.$('qiblaView').hidden = true; window.removeEventListener('deviceorientationabsolute', onOri, true); }
  };
  let heading = null, buzzed = false;
  function onOri(e) {
    if (e.alpha == null) return;
    const scr = (screen.orientation && screen.orientation.angle) || 0;
    heading = (360 - e.alpha + scr) % 360;
    const q = Q.info(); if (!q) return;
    L.$('qiblaDial').setAttribute('transform', `rotate(${-heading})`);
    const diff = ((q.deg - heading + 540) % 360) - 180, ok = Math.abs(diff) < 4;
    L.$('qiblaSvg').classList.toggle('on-target', ok);
    L.$('qiblaNote').textContent = ok ? L.t('Phone menghadap kiblat.') : L.t(`Pusing ${diff > 0 ? 'ke kanan' : 'ke kiri'} ${Math.abs(Math.round(diff))}°`);
    if (ok && !buzzed && navigator.vibrate) { navigator.vibrate(40); buzzed = true; } if (!ok) buzzed = false;
  }
  P.summary = () => P.today.filter(p => p.key !== 'imsak').map(p => `${p.name} ${L.fmtTime(new Date(p.at))}`).join(', ');

  /* peringatan sebelum waktu + bila masuk waktu */
  setInterval(() => {
    if (!P.ready) return;
    const now = Date.now(), day = L.localDay();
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
    : c <= 57 ? ['Gerimis', 'drizzle'] : c <= 67 ? ['Hujan', 'rain'] : c <= 77 ? ['Salji', 'snow'] : c === 80 ? ['Hujan renyai', 'drizzle'] : c === 81 ? ['Hujan', 'rain'] : c === 82 ? ['Hujan lebat', 'rain'] : c <= 86 ? ['Salji', 'snow'] : ['Ribut petir', 'storm'];   // WMO 80-82 hujan lebat sedikit-sederhana-lebat, 85-86 salji
  const W = L.weather = { now: null, at: 0 };
  W.load = async (force) => {
    if (!force && Date.now() - W.at < 20 * 60000) return;
    W.at = Date.now();
    try {
      await geocode(); if (!L.prayer.ready) L.prayer.load();   // bandar baru dikenal pasti: kira waktu solat
      if (L.S.lat == null) return;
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
