/* Lekir · Ujian suara & bunyi (Settings): speaker/earbud, rakam + main balik, apa Google dengar, apa Gemini dengar.
   Tujuan: tahu sama ada masalah pada mic, bunyi, atau AI. Semua keputusan juga masuk log diagnostik. */
(function () {
  'use strict';
  const L = window.L;
  const D = (e, d) => L.diag && L.diag.mark(e, d);
  const T = (s) => (L.t ? L.t(s) : s);
  const REC_SEC = 5;
  let last = null;      // rakaman terakhir: { pcm16k: Int16Array, raw: Float32Array, rate, info, stats }
  let running = false;

  const out = () => document.getElementById('atOut');
  const bar = () => document.getElementById('atMeter');
  function show(html) { const o = out(); if (o) { o.hidden = false; o.innerHTML = html; } }
  function meter(v) { const b = bar(); if (!b) return; b.hidden = false; b.firstElementChild.style.width = Math.min(100, Math.round(v * 100)) + '%'; }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const db = (x) => x > 0 ? Math.round(20 * Math.log10(x)) : -99;

  function route() {
    const e = (L.earbud && L.earbud.info) || {};
    if (!L.native) return T('Peranti ini (penyemak imbas)');
    if (e.active) return T('Earbud') + ' (' + (e.name || 'Bluetooth') + ')';
    if (e.earbud) return T('Earbud bersambung tapi tidak aktif') + ' (' + (e.state || '') + ')';
    return T('Speaker phone');
  }

  /* ---------- 1. speaker / earbud ---------- */
  async function speaker() {
    const where = route();
    show(`<b>${T('Bunyi sepatutnya keluar di')}:</b> ${esc(where)}<br>${T('Dengar: bunyi "ding", kemudian Lekir bercakap.')}`);
    D('ujian bunyi', where);
    try { L.sound.chirp('wake'); } catch (e) {}
    await L.sleep(600);
    const line = L.S.uiLang === 'en' ? `Sound test. This is ${L.S.botName || 'Lekir'}. If you can hear my voice clearly, the speaker works.` : `Ujian bunyi. Ini ${L.S.botName || 'Lekir'}. Kalau awak dengar suara saya dengan jelas, bunyi berfungsi.`;
    try { await L.tts.speak(line); } catch (e) {}
    show(`<b>${T('Bunyi sepatutnya keluar di')}:</b> ${esc(where)}<br>${T('Dengar suara Lekir di tempat itu? Jika tidak, bunyi tersalah laluan: hantar log kepada Claude.')}`);
  }

  /* ---------- 2. rakam + main balik ---------- */
  async function record() {
    let stream;
    /* sama seperti Mod Live, supaya ujian ini dengar apa yang Gemini dengar */
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
    catch (e) { show(`<b>${T('Mikrofon tidak dapat dibuka')}</b>: ${esc(e.name || e.message)}. ${T('Semak kebenaran mikrofon untuk Lekir.')}`); D('ujian mic: gagal buka', e.name || e.message); return null; }
    const tr = stream.getAudioTracks()[0], st = tr && tr.getSettings ? tr.getSettings() : {};
    const ac = L.sound.unlock(); try { if (ac.state === 'suspended') await ac.resume(); } catch (e) {}
    const src = ac.createMediaStreamSource(stream), sp = ac.createScriptProcessor(4096, 1, 1);
    const chunks = [], down = new L.Down16k(ac.sampleRate), pcm = [];
    let peak = 0, clip = 0, n = 0, t0 = Date.now();
    const frames = [];   // rms setiap blok, untuk anggar bunyi latar vs suara
    sp.onaudioprocess = (ev) => {
      const ch = ev.inputBuffer.getChannelData(0); chunks.push(new Float32Array(ch));
      let sq = 0; for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > peak) peak = a; if (a > 0.98) clip++; sq += ch[i] * ch[i]; down.push(ch[i], pcm); }
      n += ch.length; const rms = Math.sqrt(sq / ch.length); frames.push(rms); meter(Math.min(1, rms * 8));
    };
    src.connect(sp); sp.connect(ac.destination);
    const tick = setInterval(() => { const left = Math.max(0, REC_SEC - Math.floor((Date.now() - t0) / 1000)); const o = document.getElementById('atCount'); if (o) o.textContent = left; }, 250);
    show(`<b>${T('Bercakap sekarang')}</b> (<span id="atCount">${REC_SEC}</span> s): ${T('sebut ayat biasa, contohnya "Lekir, apa cuaca hari ini?"')}<br>${T('Mic')}: ${esc(tr ? tr.label : '?')}`);
    await L.sleep(REC_SEC * 1000);
    clearInterval(tick);
    try { src.disconnect(); sp.disconnect(); } catch (e) {}
    meter(0);
    const raw = new Float32Array(n); let o = 0; chunks.forEach(c => { raw.set(c, o); o += c.length; });
    const sorted = frames.slice().sort((a, b) => a - b);
    const noise = sorted[Math.floor(sorted.length * 0.15)] || 0, speech = sorted[Math.floor(sorted.length * 0.9)] || 0;
    const stats = { peakDb: db(peak), speechDb: db(speech), noiseDb: db(noise), snr: db(speech) - db(noise), clipPct: n ? Math.round(clip / n * 1000) / 10 : 0 };
    const info = { label: tr ? tr.label : '', rate: ac.sampleRate, micRate: st.sampleRate || '', aec: st.echoCancellation, ns: st.noiseSuppression, agc: st.autoGainControl, route: route() };
    last = { pcm16k: new Int16Array(pcm), raw, rate: ac.sampleRate, info, stats, stream };
    D('ujian mic', `${info.label} · ${info.rate} Hz · suara ${stats.speechDb} dB · latar ${stats.noiseDb} dB · SNR ${stats.snr} dB · puncak ${stats.peakDb} dB · klip ${stats.clipPct}% · ${info.route}`);
    return last;
  }
  function verdict(s) {
    if (s.speechDb <= -55) return T('Tiada suara masuk langsung: mic mungkin salah (contoh earbud tak aktif) atau disekat.');
    if (s.speechDb < -38) return T('Suara terlalu perlahan: dekatkan mic / cakap lebih kuat.');
    if (s.clipPct > 1) return T('Suara terlalu kuat sampai pecah: jauhkan sedikit.');
    if (s.snr < 10) return T('Bunyi latar hampir sama kuat dengan suara: tempat bising atau mic kurang jelas.');
    return T('Mic OK: suara jelas dan cukup kuat.');
  }
  async function playback() {
    if (running) return; running = true;
    try {
      const r = await record(); if (!r) return;
      const s = r.stats;
      show(`<b>${esc(verdict(s))}</b><br>${T('Suara')} ${s.speechDb} dB · ${T('latar')} ${s.noiseDb} dB · SNR ${s.snr} dB · ${T('pecah')} ${s.clipPct}%<br>${T('Mic')}: ${esc(r.info.label)} · ${r.info.rate} Hz · ${T('bunyi keluar')}: ${esc(r.info.route)}<br><i>${T('Sekarang main balik apa yang Gemini dengar (16 kHz)…')}</i>`);
      /* main versi 16 kHz (apa yang Live hantar ke Gemini); stream mic masih terbuka supaya bunyi ikut laluan yang sama */
      const ac = L.sound.unlock(), b = ac.createBuffer(1, r.pcm16k.length, 16000), f = b.getChannelData(0);
      for (let i = 0; i < f.length; i++) f[i] = r.pcm16k[i] / 32768;
      const node = ac.createBufferSource(); node.buffer = b; node.connect(ac.destination); node.start();
      await L.sleep(b.duration * 1000 + 300);
      show(`<b>${esc(verdict(s))}</b><br>${T('Suara')} ${s.speechDb} dB · ${T('latar')} ${s.noiseDb} dB · SNR ${s.snr} dB · ${T('pecah')} ${s.clipPct}%<br>${T('Mic')}: ${esc(r.info.label)} · ${r.info.rate} Hz · ${T('bunyi keluar')}: ${esc(r.info.route)}<br>${T('Rakaman tadi jelas? Kalau pelik/berdesir, masalah pada mic. Kalau jelas, tekan "Uji apa Gemini dengar".')}`);
    } finally { if (last && last.stream) { last.stream.getTracks().forEach(t => t.stop()); last.stream = null; } running = false; if (L.native && L.native.audioRouteRefresh) try { L.native.audioRouteRefresh(); } catch (e) {} }
  }

  /* ---------- 3. Google dengar (pengecaman suara mod biasa / wake word) ---------- */
  function google() {
    if (!L.stt || !L.stt.available) { show(T('Pengecaman suara Google tiada pada peranti ini.')); return; }
    show(`<b>${T('Bercakap sekarang')}</b>: ${T(`sebut "${L.S.botName || 'Lekir'}, pukul berapa sekarang?"`)}<br>${T('Mic')}: ${esc(route())}`);
    let got = '';
    L.stt.start({
      lang: L.S.lang, purpose: 'command',
      onPartial: (t) => { got = t; show(`<b>${T('Google dengar')}:</b> ${esc(t)}…`); },
      onError: (e) => { D('ujian google: ralat', e); if (e !== 'no-speech') show(`<b>${T('Ralat')}:</b> ${esc(e)}`); },
      onEnd: (t) => {
        t = t || got; D('ujian google', t || '(tiada)');
        const wake = t && L.wake && L.wake.find(t) >= 0;
        show(t ? `<b>${T('Google dengar')}:</b> "${esc(t)}"<br>${wake ? T(`Nama "${L.S.botName || 'Lekir'}" dikesan ✓`) : T(`Nama "${L.S.botName || 'Lekir'}" TIDAK dikesan dalam ayat ini.`)}` : T('Google tak dengar apa-apa. Cuba lebih dekat dengan mic, atau semak "Rakam 5 saat".'));
      }
    });
  }

  /* ---------- 4. apa Gemini dengar ---------- */
  function wav16(pcm) {
    const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    new Int16Array(b, 44).set(pcm); return new Uint8Array(b);
  }
  async function gemini() {
    if (running) return;
    if (!L.S.geminiKey) { show(T('Perlu kunci Gemini dalam Settings dahulu.')); return; }
    if (!L.online()) { show(T('Perlu internet untuk ujian ini.')); return; }
    running = true;
    try {
      const r = await record(); if (!r) return;
      if (r.stream) { r.stream.getTracks().forEach(t => t.stop()); r.stream = null; }
      show(`<i>${T('Menghantar rakaman ke Gemini…')}</i>`);
      const model = /2\.5|3\./.test(L.S.geminiModel || '') ? L.S.geminiModel : 'gemini-2.5-flash';
      const body = {
        contents: [{ role: 'user', parts: [
          { text: 'This is a 5 second recording from a phone microphone in Malaysia. The speaker usually talks in Malaysian Malay or English. Transcribe EXACTLY what is said (do not translate, do not guess words that are not there). Then judge the audio. Reply only as JSON: {"text": "...", "language": "Malay|English|mixed|other: <name>|none", "clarity": "clear|muffled|noisy|distorted|too quiet|silence", "note": "one short sentence in Malay about the audio quality"}' },
          { inline_data: { mime_type: 'audio/wav', data: L.b64FromBytes(wav16(r.pcm16k)) } }
        ] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0, maxOutputTokens: 400 }
      };
      if (/2\.5-flash/.test(model)) body.generationConfig.thinkingConfig = { thinkingBudget: 0 };
      const t0 = Date.now();
      const res = await L.http(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': L.S.geminiKey }, body, timeout: 45000 });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { show(`<b>${T('Gemini gagal')}</b> (${res.status}): ${esc(data.error && data.error.message)}`); D('ujian gemini: gagal', res.status); return; }
      const txt = ((data.candidates || [])[0] || {}).content ? data.candidates[0].content.parts.filter(p => p.text && !p.thought).map(p => p.text).join('') : '';
      let j = {}; try { j = JSON.parse(txt.replace(/^```json|```$/g, '').trim()); } catch (e) { j = { text: txt }; }
      D('ujian gemini', `${((Date.now() - t0) / 1000).toFixed(1)} s · ${j.language || '?'} · ${j.clarity || '?'} · "${(j.text || '').slice(0, 60)}"`);
      const s = r.stats, bad = j.language && !/malay|english|mixed|none/i.test(j.language);
      show(`<b>${T('Gemini dengar')}:</b> "${esc(j.text || '')}"<br>${T('Bahasa')}: ${esc(j.language || '?')} · ${T('Kejelasan')}: ${esc(j.clarity || '?')}<br>${esc(j.note || '')}<br>${T('Mic')}: ${T('suara')} ${s.speechDb} dB · SNR ${s.snr} dB · ${esc(r.info.route)}${bad ? '<br><b>' + T('Gemini sangka bahasa lain: audio kurang jelas. Cuba tanpa earbud untuk banding.') + '</b>' : ''}`);
    } catch (e) { show(`<b>${T('Ralat')}:</b> ${esc(e.message || e.code || e)}`); }
    finally { running = false; if (L.native && L.native.audioRouteRefresh) try { L.native.audioRouteRefresh(); } catch (e) {} }
  }

  /* ---------- 5. ajar sebutan "Lekir" (wake word offline) ---------- */
  const kwsWait = {};
  window.LekirNative.onKws = (type, id, json) => { const k = type + ':' + id, f = kwsWait[k]; if (f) { delete kwsWait[k]; let o = {}; try { o = JSON.parse(json || '{}'); } catch (e) {} f(o); } };
  const kwsCall = (type, id, fn) => new Promise((res) => { kwsWait[type + ':' + id] = res; setTimeout(() => { if (kwsWait[type + ':' + id]) { delete kwsWait[type + ':' + id]; res({ error: 'timeout' }); } }, 20000); fn(); });
  const rec = (id, sec) => kwsCall('recorded', id, () => L.native.kwsRecord(id, sec));
  const scanK = (id, kw, thr) => kwsCall('scan', id, () => L.native.kwsScan(id, kw, thr));
  function wshow(html) { const o = document.getElementById('wakeCalOut'); if (o) { o.hidden = false; o.innerHTML = html; } }
  async function countdown(msg, sec) { for (let i = sec; i > 0; i--) { wshow(msg + ` <b>${i}</b>`); await L.sleep(1000); } }
  async function calibrate() {
    if (running) return;
    if (!L.native || !L.stt.kwsAvailable()) { wshow(T('Wake word offline tiada dalam APK ini.')); return; }
    running = true;
    try {
      const probeLines = (L.native.kwsProbe() || '').split('\n').map(s => s.trim()).filter(Boolean);
      const probe = probeLines.join('/'), pos = [];
      for (let i = 1; i <= 3; i++) {
        await countdown(`${T('Bersedia: sebut')} <b>"Lekir"</b> ${T('sekali, macam biasa awak panggil')} (${i}/3)…`, 2);
        wshow(`🎙 <b>${T('Sebut "Lekir" sekarang!')}</b> (${i}/3)`);
        const r = await rec('p' + i, 2.5);
        if (r.error) { wshow(T('Mic tak dapat dibuka') + ': ' + esc(r.error)); return; }
        if (r.rms < 0.003) { wshow(T('Tak dengar apa-apa. Cuba lagi dengan suara lebih kuat.')); return; }
        pos.push('p' + i);
      }
      await countdown(T('Sekarang sebut ayat biasa TANPA nama, contohnya "Selamat pagi, hari ini cuaca panas"…'), 2);
      wshow(`🎙 <b>${T('Cakap ayat biasa sekarang (tanpa "Lekir")')}</b>`);
      const n = await rec('n1', 4);
      wshow(`<i>${T('Menganalisis sebutan awak…')}</i>`);
      /* sebutan mana yang padan dengan suara awak */
      const hitCount = {};
      for (const id of pos) { const r = await scanK(id, probe, 0.12); (r.hits || []).forEach(h => { hitCount[h] = (hitCount[h] || 0) + 1; }); }
      const negHits = n.error ? [] : ((await scanK('n1', probe, 0.12)).hits || []);
      const chosen = Object.keys(hitCount).filter(h => !negHits.includes(h));
      const extra = probeLines.filter(l => { const m = l.match(/@(\S+)$/); return m && chosen.includes(m[1]); }).map(l => l.replace(/@\S+$/, '@LEKIR')).join('/');
      /* sahkan dengan tetapan sebenar */
      let sens = L.S.wakeSens || 'mid', found = 0, falseHit = false;
      const verify = async (s) => { let f = 0; for (const id of pos) { const r = await scanK(id, extra, { low: 0.30, mid: 0.22, high: 0.15 }[s]); if ((r.hits || []).length) f++; } const nr = n.error ? {} : await scanK('n1', extra, { low: 0.30, mid: 0.22, high: 0.15 }[s]); return { f, fp: !!(nr.hits || []).length }; };
      let v = await verify(sens); found = v.f; falseHit = v.fp;
      if (found < 2 && sens !== 'high') { const v2 = await verify('high'); if (v2.f > found && !v2.fp) { sens = 'high'; found = v2.f; falseHit = v2.fp; } }
      if (falseHit && sens !== 'low') { const v3 = await verify('low'); if (!v3.fp && v3.f >= 2) { sens = 'low'; found = v3.f; falseHit = false; } }
      /* ajar gagal: JANGAN timpa sebutan & kepekaan yang sudah elok */
      if (found >= 2 || !L.S.wakeCal) { L.S.wakeExtra = extra; L.S.wakeSens = sens; L.S.wakeCal = { found, of: 3, falseHit, variants: chosen.length, at: Date.now() }; }
      if (found >= 2 && L.S.wakeEngine === 'google') L.S.wakeEngine = 'auto';
      L.save();
      D('wake: ajar sebutan', `${found}/3 dikesan · salah ${falseHit ? 'YA' : 'tiada'} · ${chosen.length} sebutan · kepekaan ${sens} · ${chosen.slice(0, 6).join(',')}`);
      wshow(found >= 2
        ? `<b>${T('Siap!')}</b> ${T('Lekir kenal sebutan awak')}: ${found}/3 ${T('dikesan')}${falseHit ? ' · ' + T('ada salah dengar pada ayat biasa, cuba "Rendah"') : ''}. ${T('Kepekaan')}: ${T({ low: 'Rendah', mid: 'Sederhana', high: 'Tinggi' }[sens] || sens)}.`
        : `<b>${T('Kurang jelas')}</b>: ${found}/3 ${T('dikesan')}. ${T('Cuba lagi di tempat senyap, sebut dengan jelas. Atau guna Google untuk wake word.')}`);
      L.emit('wakeCal');
    } finally { running = false; }
  }

  L.audioTest = { speaker, playback, google, gemini, calibrate, last: () => last };
  document.addEventListener('click', (e) => {
    const id = e.target && e.target.id;
    if (id === 'btnAtSpeaker') speaker();
    else if (id === 'btnAtRec') playback();
    else if (id === 'btnAtGoogle') google();
    else if (id === 'btnAtGemini') gemini();
    else if (id === 'btnWakeCal') calibrate();
  });
})();
