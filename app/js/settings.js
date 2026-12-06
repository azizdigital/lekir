/* Lekir · Settings dan setup kali pertama (dipandu oleh Lekir). */
(function () {
  'use strict';
  const L = window.L, $ = L.$;
  const VOICES = [['Charon', 'Charon · lelaki, tenang'], ['Puck', 'Puck · lelaki, ceria'], ['Fenrir', 'Fenrir · lelaki, bersemangat'], ['Orus', 'Orus · lelaki, tegas'], ['Kore', 'Kore · perempuan, tegas'], ['Aoede', 'Aoede · perempuan, santai'], ['Leda', 'Leda · perempuan, muda'], ['Zephyr', 'Zephyr · perempuan, ceria']];
  const COLORS = [['', 'Ikut gaya'], ['#33E6FF', 'Cyan'], ['#3CF0D2', 'Teal'], ['#8CFF1A', 'Hijau Lekir'], ['#7CFFB2', 'Hijau lembut'], ['#FFD23F', 'Kuning'], ['#FF7AB6', 'Merah jambu'], ['#B48CFF', 'Ungu'], ['#FFFFFF', 'Putih']];
  const LOOKS = [['minimal', 'Minimal', '#05070A', '#33E6FF'], ['hud', 'HUD', '#020703', '#8CFF1A'], ['pixel', 'Pixel', '#120E22', '#7CFFB2']];

  const f = {
    text: (k, label, help, type = 'text') => `<div class="field"><label for="s-${k}">${label}</label><input id="s-${k}" data-k="${k}" type="${type}" value="${L.esc(L.S[k])}">${help ? `<small>${help}</small>` : ''}</div>`,
    num: (k, label, help) => f.text(k, label, help, 'number'),
    sel: (k, label, opts, help) => `<div class="field"><label for="s-${k}">${label}</label><select id="s-${k}" data-k="${k}">${opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${L.esc(v)}" ${String(L.S[k]) === String(v) ? 'selected' : ''}>${L.esc(t)}</option>`; }).join('')}</select>${help ? `<small>${help}</small>` : ''}</div>`,
    sw: (k, label) => `<label class="switch">${label}<input type="checkbox" data-k="${k}" ${L.S[k] ? 'checked' : ''}></label>`,
    looks: () => `<div class="looks">${LOOKS.map(([v, t, bg, c]) => `<button class="look-opt ${L.S.look === v ? 'on' : ''}" data-pick="${v}" style="background:${bg};color:${c}">${t}</button>`).join('')}</div>`,
    btn: (id, label, cls = 'ghost') => `<button class="pill-btn ${cls}" id="${id}">${label}</button>`
  };

  function render() {
    const u = L.usageToday(), hub = L.S.hub, isApk = !!L.native;
    $('settingsBody').innerHTML = `
      ${f.sel('uiLang', 'Bahasa / Language', [['ms', 'Bahasa Melayu'], ['en', 'English']])}
      <h3>Rupa</h3>${f.looks()}
      ${f.sw('lookByTime', 'Tukar gaya ikut masa (HUD siang, minimal malam)')}
      ${f.sel('eyeColor', 'Warna mata', COLORS)}
      ${f.sw('oledShift', 'Lindungi skrin OLED (anjak sedikit setiap 2 minit)')}
      ${f.sw('dimIdle', 'Malapkan skrin bila idle')}
      ${f.sw('nightSleep', 'Tidur waktu malam (11 malam – 6 pagi), skrin gelap')}
      ${f.num('idleSec', 'Tunjuk jam selepas idle (saat)')}
      <h3>Identiti</h3>
      ${f.text('botName', 'Nama robot (juga wake word)')}
      ${f.text('userName', 'Nama awak')}
      ${f.sel('personality', 'Personaliti', [['campur', 'Campur (ikut situasi)'], ['ceria', 'Ceria & kelakar'], ['tenang', 'Tenang & sopan'], ['nakal', 'Nakal sikit']])}
      ${f.text('deviceName', 'Nama phone ini', 'Contoh: P30 Meja kerja. Dipaparkan di Hub PC.')}
      <h3>Otak AI</h3>
      ${f.text('geminiKey', 'Kunci Gemini (percuma)', 'Dapatkan di <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a>. Diperlukan untuk Mod Live dan sembang.', 'password')}
      ${f.text('groqKey', 'Kunci Groq (percuma, backup)', 'Dapatkan di <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>.', 'password')}
      ${f.sw('useHubClaude', 'Soalan susah guna Claude melalui pelan Pro (Hub PC)')}
      ${f.text('claudeKey', 'Kunci API Claude (pilihan)', 'Hanya jika mahu Claude bila PC tutup. Dibilkan ikut guna.', 'password')}
      ${f.text('geminiModel', 'Model Gemini (sembang)')}
      ${f.text('groqModel', 'Model Groq')}
      <h3>Suara & Mod Live</h3>
      ${f.sel('mainMode', 'Cara utama bersembang', [['live', 'Mod Live (masa nyata)'], ['classic', 'Mod biasa (dengar → jawab)']])}
      ${f.text('liveModel', 'Model Live', 'Jika Mod Live gagal, cuba gemini-3.1-flash-live-preview.')}
      ${f.sel('persona', 'Persona', [['lekir', 'Lekir (asal)'], ['british', (L.S.personaBritishName || 'British') + ' · lelaki British, tenang & formal'], ['tactical', (L.S.personaTacticalName || 'Taktikal') + ' · perempuan, tegas & cekap']])}
      ${L.S.persona === 'british' ? f.text('personaBritishName', 'Nama persona ini', 'Nama pilihan awak. Wake word kekal "Lekir".') : ''}
      ${L.S.persona === 'tactical' ? f.text('personaTacticalName', 'Nama persona ini', 'Nama pilihan awak. Wake word kekal "Lekir".') : ''}
      ${f.sw('liveBargeIn', 'Boleh potong cakap Lekir dengan suara (guna earphone sahaja; dengan speaker phone biar mati)')}
      ${L.S.persona === 'lekir' ? f.sel('liveVoice', 'Suara Mod Live', VOICES) : `<p class="note">Mod Live guna suara ${L.S.persona === 'british' ? 'Charon dengan loghat British' : 'Kore, tegas'}. Mod biasa guna suara offline ${L.S.persona === 'british' ? 'English British lelaki' : 'English British perempuan'} + Bahasa Melayu.</p>`}
      ${isApk ? f.sel('voiceEngine', 'Suara mod biasa', [['lekir', L.persona.offlineReady() ? 'Dalam Lekir (offline, BM + English)' : 'Dalam Lekir (tiada dalam APK ini)'], ['google', 'Enjin Android (Google)']]) : ''}
      ${f.num('liveIdleSec', 'Tutup sesi Live selepas senyap (saat)')}
      ${f.sel('micMode', 'Mikrofon', [['wake', 'Wake word (panggil nama)'], ['ptt', 'Tekan untuk cakap sahaja'], ['open', 'Dengar terus (tanpa nama)']])}
      ${isApk && L.stt.kwsAvailable() ? f.sel('wakeEngine', 'Enjin wake word', [['auto', 'Offline: dengar tanpa henti, tanpa internet'], ['google', 'Google (online)']]) : ''}
      ${isApk && L.stt.kwsAvailable() && L.S.wakeEngine !== 'google' ? f.sel('wakeSens', 'Kepekaan wake word', [['low', 'Rendah (kurang salah dengar)'], ['mid', 'Sederhana'], ['high', 'Tinggi (lebih mudah dengar)']]) + f.btn('btnWakeCal', 'Ajar sebutan "Lekir" (1 minit)') + `<p class="note" id="wakeCalNote">${wakeNote()}</p><div id="wakeCalOut" class="note at-out" hidden></div>` : ''}
      ${isApk ? f.sel('audioRoute', 'Earbud Bluetooth', [['auto', 'Auto: mic + suara di earbud bila bersambung'], ['off', 'Matikan (ikut Android)']]) : ''}
      ${isApk ? f.sw('earbudTap', 'Tap earbud = panggil / hentikan Lekir') : ''}
      ${isApk ? `<p class="note" id="earbudNote">${earbudNote()}</p>` : ''}
      ${f.sel('lang', 'Bahasa dengar (mod biasa)', [['ms-MY', 'Bahasa Melayu'], ['en-US', 'English'], ['zh-CN', '中文'], ['ta-IN', 'தமிழ்'], ['ar-SA', 'العربية']])}
      ${f.num('rate', 'Kelajuan cakap (0.7 – 1.5)')}
      ${f.num('pitch', 'Nada suara (0.6 – 2)')}
      ${f.sw('followUp', 'Terus dengar selepas menjawab')}
      ${f.sw('speakTyped', 'Bercakap juga bila saya taip')}
      ${isApk ? f.btn('btnTtsSettings', 'Buka setting suara Android (TTS)') : ''}
      <h3>Kamera</h3>
      ${f.sw('camera', 'Mata ikut muka saya')}
      ${f.sw('gestures', 'Isyarat tangan: tapak tangan = panggil/berhenti, ibu jari = ya/tak')}
      ${f.sw('mirror', 'Terbalikkan arah pandangan')}
      <h3>Solat & cuaca</h3>
      ${f.text('city', 'Bandar', 'Untuk cuaca dan zon solat automatik.')}
      ${(() => { const Z = (L.solatKira && L.solatKira.ZON) || [], cur = L.S.prayerZoneManual ? L.S.prayerZone : '';
        const groups = [...new Set(Z.map(z => z[1]))].map(n => `<optgroup label="${L.esc(n)}">${Z.filter(z => z[1] === n).map(z => `<option value="${z[0]}" ${cur === z[0] ? 'selected' : ''}>${z[0]} · ${L.esc(z[2])}</option>`).join('')}</optgroup>`).join('');
        return `<div class="field"><label for="s-prayerZonePick">Zon JAKIM</label><select id="s-prayerZonePick" data-k="prayerZonePick"><option value="" ${cur ? '' : 'selected'}>Automatik ikut bandar${!cur && L.S.prayerZone ? ' (' + L.S.prayerZone + ')' : ''}</option>${groups}</select><small>Lekir guna waktu solat dalam phone (tanpa internet). Untuk data rasmi JAKIM sebulan, cakap \"Lekir, kemas kini waktu solat JAKIM\".</small></div>`; })()}
      ${f.num('prayerBefore', 'Peringatan sebelum waktu (minit, 0 = tiada)')}
      ${f.sw('azan', 'Mainkan azan bila masuk waktu')}
      <div class="row-inline"><label class="pill-btn ghost" style="display:flex;align-items:center">Pilih fail azan<input type="file" accept="audio/*" id="azanFile" hidden></label><label class="pill-btn ghost" style="display:flex;align-items:center">Fail azan Subuh<input type="file" accept="audio/*" id="azanSubuhFile" hidden></label></div>
      <small class="note">Guna rakaman azan yang awak ada hak untuk guna. Tanpa fail, Lekir bunyikan loceng lembut.</small>
      ${f.sw('brief', 'Briefing pagi (cuaca, solat, peringatan)')}
      <h3>Hub PC</h3>
      <p class="note">${hub.token ? `Dipair dengan <b>${L.esc(hub.name || 'PC')}</b> · ${L.link.connected ? 'bersambung' : 'tidak bersambung'}` : 'Belum dipair dengan PC.'}</p>
      ${L.electron ? `<p class="note">Ini muka Lekir di PC: bersambung terus ke Hub ini, tiada pairing diperlukan.</p>` : L.link.supported ? `<div class="row-inline">${f.btn('btnPair', hub.token ? 'Pair semula (imbas QR)' : 'Pair dengan PC (imbas QR)', '')}${hub.token ? f.btn('btnUnpair', 'Putuskan') : ''}</div>`
        : '<p class="note">Sambungan PC perlukan APK Lekir (Chrome sekat PWA daripada bercakap dengan alamat dalam rumah).</p>'}
      <h3>Transkrip mesyuarat offline</h3>
      ${isApk ? whisperBlock() : '<p class="note">Transkrip offline dalam phone perlukan APK Lekir. Tanpanya, transkrip dibuat oleh Hub PC.</p>'}
      <h3>Terjemah offline</h3>
      ${isApk ? `<p class="note">Muat turun pakej bahasa (lebih kurang 30MB setiap satu): BM, English, Mandarin, Tamil, Arab.</p>${f.btn('btnTrModels', 'Muat turun pakej bahasa')}` : '<p class="note">Terjemah offline perlukan APK Lekir.</p>'}
      <h3>Penggunaan hari ini</h3>
      <div class="meter"><div><b>${u.live}</b>minit Live</div><div><b>${u.gemini}</b>soalan Gemini</div><div><b>${u.groq}</b>soalan Groq</div><div><b>${u.claude}</b>soalan Claude</div><div><b>${u.search}</b>carian</div><div><b>${u.offline || 0}</b>jawapan offline</div></div>
      ${isApk ? `<h3>Android</h3><div class="row-inline">${f.btn('btnBattery', 'Benarkan jalan di belakang (bateri)')}${f.btn('btnLauncher', 'Jadikan Lekir skrin utama')}${f.btn('btnAppInfo', 'Kebenaran app')}</div>
        <p class="note">Huawei: Settings › Apps › Launch › Lekir › "Manage manually", hidupkan ketiga-tiga suis.</p>` : ''}
      <h3>Ujian suara &amp; bunyi</h3>
      <p class="note">Untuk tahu masalah pada mic, bunyi atau AI. Buat ikut turutan. Keputusan juga masuk log diagnostik.</p>
      <div class="row-inline">${f.btn('btnAtSpeaker', '1. Uji speaker / earbud')}${f.btn('btnAtRec', '2. Rakam 5 saat + main balik')}${f.btn('btnAtGoogle', '3. Uji Google dengar')}${f.btn('btnAtGemini', '4. Uji apa Gemini dengar')}</div>
      <div id="atMeter" class="at-meter" hidden><div></div></div>
      <div id="atOut" class="note at-out" hidden></div>
      <h3>Diagnostik</h3>
      <p class="note">Rekod masa Lekir (sambungan Live, berapa lama Gemini menjawab, panggilan internet, muat suara). Disimpan dalam phone 3 hari, kekal walaupun Lekir ditutup. Tiada kunci API atau isi perbualan penuh.</p>
      <div class="row-inline">${f.btn('btnDiagCopy', 'Salin log sesi ini')}${f.btn('btnDiagPrev', 'Salin log 3 hari')}${f.btn('btnDiagShow', 'Tunjuk 30 baris terakhir')}</div>
      <pre id="diagOut" class="diag-pre" hidden></pre>
      <h3>Data</h3>
      <div class="row-inline">${f.btn('btnSetup', 'Ulang setup')}${f.btn('btnClearChat', 'Padam sejarah sembang')}</div>
      <p class="note">Lekir ${L.version} · ${L.platform}</p>`;
  }

  function whisperBlock() {
    const W = L.whisperLocal, s = W.status();
    if (!s || !s.lib) return `<p class="note">${s && s.why === 'cpu' ? 'Cip phone ini tidak menyokong transkrip offline. Transkrip akan dibuat oleh Hub PC.' : 'Enjin transkrip tiada dalam APK ini. Kemas kini Lekir ke versi terbaharu.'}</p>`;
    const MODELS = [['tiny', 'tiny · 75 MB · paling laju'], ['base', 'base · 142 MB · seimbang (disyorkan)'], ['small', 'small · 466 MB · paling tepat, perlahan']];
    const st = m => s.models[m] && s.models[m].ready ? '✓' : '○';
    return `<p class="note" id="whStatus">${MODELS.map(([m]) => `${st(m)} ${m}`).join(' · ')}${s.downloading ? ` · memuat turun ${L.esc(s.downloading)} ${s.pct >= 0 ? s.pct + '%' : ''}` : ''}</p>
      ${f.sel('meetModel', 'Model transkrip', MODELS)}
      <div class="row-inline">${f.btn('btnWhDl', 'Muat turun model ini')}${s.models[L.S.meetModel] && s.models[L.S.meetModel].ready ? f.btn('btnWhDel', 'Padam model ini') : ''}</div>
      <small class="note">Muat turun sekali dengan WiFi. Selepas itu transkrip berjalan 100% offline dalam phone.</small>
      ${f.sel('meetLang', 'Bahasa mesyuarat', [['auto', 'Auto (BM + English bercampur)'], ['ms', 'Bahasa Melayu'], ['en', 'English']])}
      ${f.sw('meetRefine', 'Kemas transkrip selepas mesyuarat (lebih tepat, guna bateri)')}
      ${f.sw('meetSendToPc', 'Hantar ke Hub PC bila bersambung (simpan di PC + minit mesyuarat)')}`;
  }
  /* kemajuan muat turun: kemas kini baris status sahaja (lukis semula penuh buang teks yang sedang ditaip) */
  L.on('whisperDl', (o) => {
    if (!(L.ui.screen && L.ui.screen() === 'settings')) return;
    if (o && (o.done || o.error)) return render();
    const st = document.getElementById('whStatus'); if (st && o) st.textContent = `${L.t('memuat turun')} ${o.model || ''} ${o.pct >= 0 ? o.pct + '%' : ''}`;
  });

  function apply(k) {
    if (['look', 'lookByTime', 'eyeColor', 'botName'].includes(k)) L.ui.applyLook();   // botName: label, placeholder & tajuk
    if (k === 'uiLang') { L.i18n.set(L.S.uiLang); render(); }
    if (k === 'meetModel') render();
    if (k === 'persona' || k === 'voiceEngine') { L.persona.sync(); if (k === 'persona') { render(); if (L.live && L.live.active && L.live.active()) L.live.stop(); } }
    if (k === 'personaBritishName' || k === 'personaTacticalName') L.persona.sync();
    if (k === 'city') { L.S.lat = L.S.lon = null; L.S.cityLabel = ''; L.S.prayerZone = ''; L.S.prayerZoneManual = false; L.save(); L.weather.load(true); L.prayer.load(); }
    if (k === 'prayerZone') L.prayer.load();
    if (k === 'prayerZonePick') { const v = L.S.prayerZonePick; delete L.S.prayerZonePick; L.S.prayerZone = v; L.S.prayerZoneManual = !!v; L.save(); L.prayer.ready = false; L.prayer.load(); render(); }
    if (k === 'camera' || k === 'gestures') { (L.S.camera || L.S.gestures) ? L.camera.start('main') : L.camera.stop('main'); }
    if (k === 'micMode' || k === 'botName' || k === 'mainMode') L.app.resumeListening('settings');
    if (k === 'audioRoute' || k === 'earbudTap') L.earbud && L.earbud.sync();
    if (k === 'wakeEngine') render();
  }
  function wakeNote() {
    const c = L.S.wakeCal;
    if (L.stt.wakeEngine() !== 'offline') return L.t('Sekarang guna Google.');
    if (!c) return L.t('Belum diajar. Tekan "Ajar sebutan" supaya Lekir kenal cara awak sebut namanya.');
    return L.t('Sudah diajar') + `: ${c.found}/${c.of} ` + L.t('dikesan') + ` · ${new Date(c.at).toLocaleDateString()}`;
  }
  L.on('wakeCal', () => { const n = document.getElementById('wakeCalNote'); if (n) n.textContent = wakeNote(); const s = document.querySelector('[data-k="wakeSens"]'); if (s) s.value = L.S.wakeSens; });
  function earbudNote() {
    const s = (L.earbud && L.earbud.info) || {};
    if (s.perm === false) return L.t('Benarkan "Peranti berdekatan" untuk Lekir di setting Android.');
    if (!s.earbud) return L.t('Tiada earbud bersambung.');
    return L.t('Earbud:') + ' ' + (s.name || '') + ' · ' + (s.active ? L.t('mic + suara di earbud') : (s.state || ''));
  }
  L.on('earbud', () => { const n = document.getElementById('earbudNote'); if (n) n.textContent = earbudNote(); });
  $('settingsBody').addEventListener('change', async e => {
    const el = e.target, k = el.dataset && el.dataset.k;
    if (k) {
      let v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseFloat(el.value) : el.value.trim();
      /* nilai kosong/tidak sah: kekalkan yang lama (dulu idleSec jadi NaN, nama robot kosong = wake word mati) */
      if (el.type === 'number') { if (!isFinite(v)) { v = L.S[k]; el.value = v; } else { if (el.min !== '' && v < +el.min) v = +el.min; if (el.max !== '' && v > +el.max) v = +el.max; } }
      if (k === 'botName' && !v) { v = 'Lekir'; el.value = v; }
      L.S[k] = v;
      L.save(); apply(k);
    }
    if (el.id === 'azanFile' || el.id === 'azanSubuhFile') {
      const file = el.files && el.files[0]; if (!file) return;
      await L.sound.saveFile(el.id === 'azanFile' ? 'azan' : 'azanSubuh', file); L.ui.toast('Fail azan disimpan');
    }
  });
  $('settingsBody').addEventListener('click', async e => {
    const lk = e.target.closest('.look-opt[data-pick]');
    if (lk) { L.S.look = lk.dataset.pick; L.save(); L.ui.applyLook(); render(); return; }
    const id = e.target.id;
    if (id === 'btnPair') { const d = await L.camera.scanQR(); if (!d) return; const o = L.link.parsePair(d); if (!o) { L.ui.toast('QR ini bukan QR Lekir Hub'); return; } L.link.pair(o); L.ui.toast('Menyambung ke ' + (o.n || 'PC') + '…'); setTimeout(render, 3000); }
    if (id === 'btnUnpair' && await L.ui.confirm('Putuskan pairing dengan PC?')) { L.link.unpair(); render(); }
    if (id === 'btnTrModels') { L.ui.toast('Memuat turun pakej bahasa…', 8000); try { const r = await L.translate.downloadModels(); L.ui.toast('Siap: ' + Object.entries(r).map(([k, v]) => `${k}${v ? '✓' : '✗'}`).join(' ')); } catch (er) { L.ui.toast(er.message); } }
    if (id === 'btnWhDl') { L.whisperLocal.download(L.S.meetModel); L.ui.toast(L.t('Memuat turun model transkrip…'), 4000); setTimeout(render, 800); }
    if (id === 'btnWhDel' && await L.ui.confirm(L.t('Padam model transkrip ini dari phone?'))) { L.whisperLocal.remove(L.S.meetModel); render(); }
    if (id === 'btnTtsSettings') L.native.openSettings('tts');
    if (id === 'btnDiagShow') { const o = L.$('diagOut'); o.hidden = false; o.textContent = L.diag.lines(30).join('\n') || L.t('(kosong)'); }
    if (id === 'btnDiagCopy' || id === 'btnDiagPrev') {
      const txt = L.diag.report(id === 'btnDiagPrev');
      let ok = false;
      try { await navigator.clipboard.writeText(txt); ok = true; } catch (er) {
        const ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove();
      }
      L.ui.toast(L.t(ok ? 'Log disalin. Tampal dalam chat Claude.' : 'Tak dapat salin. Tekan "Tunjuk" dan ambil gambar skrin.'), 4000);
    }
    if (id === 'btnBattery') L.native.openSettings('battery');
    if (id === 'btnLauncher') L.native.openSettings('launcher');
    if (id === 'btnAppInfo') L.native.openSettings('app');
    if (id === 'btnSetup') { L.ui.show('home'); Promise.resolve(setup()).finally(() => L.app.resumeListening('setup')); }
    if (id === 'btnClearChat' && await L.ui.confirm('Padam sejarah sembang?')) { L.brain.clear(); L.ui.toast('Dipadam'); }
  });
  L.settingsUI = { render };

  /* ---------------- setup kali pertama ---------------- */
  function setup() {
    return new Promise(done => {
      const box = $('setup'); box.hidden = false; box.style.background = 'transparent';
      L.face.hudMode = true; L.face.setEmotion('excited', 2500);
      let step = 0;
      const steps = [
        () => `<div class="looks lang-pick"><button class="look-opt ${L.S.uiLang !== 'en' ? 'on' : ''}" data-lang="ms" data-noi18n>Bahasa Melayu</button><button class="look-opt ${L.S.uiLang === 'en' ? 'on' : ''}" data-lang="en" data-noi18n>English</button></div>
          <h1>Hai! Saya ${L.esc(L.S.botName)}.</h1><p>Saya robot companion awak. Mari kita kenal dulu.</p>
          ${f.text('userName', 'Nama awak')}${f.text('botName', 'Nama saya (awak panggil nama ni untuk sembang)')}`,
        () => `<h1>Pilih rupa saya</h1><p>Boleh tukar bila-bila masa, atau suruh saya: "tukar gaya HUD".</p>${f.looks()}${f.sel('personality', 'Personaliti', [['campur', 'Campur (ikut situasi)'], ['ceria', 'Ceria & kelakar'], ['tenang', 'Tenang & sopan'], ['nakal', 'Nakal sikit']])}`,
        () => `<h1>Bagi saya otak</h1><p>Kunci Gemini percuma diperlukan untuk Mod Live dan sembang. Groq ialah backup bila Gemini capai had.</p>
          ${f.text('geminiKey', 'Kunci Gemini', 'Buka <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> › Create API key › salin dan tampal di sini.', 'password')}
          ${f.text('groqKey', 'Kunci Groq (pilihan)', '<a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>', 'password')}`,
        () => `<h1>Awak tinggal di mana?</h1><p>Untuk cuaca dan waktu solat ikut zon JAKIM.</p>${f.text('city', 'Bandar atau daerah')}`,
        () => `<h1>Sambung dengan PC?</h1><p>Hub PC bagi saya kuasa tambahan: kawal PC, stream deck, Claude melalui pelan Pro, transkrip mesyuarat. Boleh buat kemudian di Settings.</p>
          ${L.electron ? '<p class="note">Muka desktop sudah bersambung terus ke Hub PC ini ✓</p>' : L.link.supported ? f.btn('btnPairSetup', L.S.hub.token ? 'Dah dipair ✓ (imbas semula)' : 'Imbas QR di Lekir Hub', '') : '<p class="note">Sambungan PC perlukan APK Lekir.</p>'}`,
        () => `<h1>Kebenaran</h1><p>Saya perlukan mikrofon (dengar awak) dan kamera (nampak awak, isyarat tangan, "ini apa?").</p>${f.btn('btnPerms', 'Benarkan mikrofon & kamera', '')}
          ${L.native ? `<p class="note">Untuk Huawei P30, benarkan juga saya jalan di belakang supaya alarm dan wake word tak dimatikan.</p>${f.btn('btnBattery2', 'Setting bateri')}` : ''}`,
        () => `<h1>Siap!</h1><p>Panggil "${L.esc(L.S.botName)}" bila-bila masa. Tekan skrin untuk butang, tahan lama untuk menu. Tapak tangan ke kamera untuk panggil saya.</p>`
      ];
      const draw = () => {
        box.innerHTML = `<div class="setup-face"></div><div class="setup-body"><div class="steps">${steps.map((_, i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div>${steps[step]()}
          <div class="setup-nav">${step ? '<button class="pill-btn ghost" id="sBack">Kembali</button>' : '<span></span>'}<button class="pill-btn" id="sNext">${step === steps.length - 1 ? 'Mula' : 'Seterusnya'}</button></div></div>`;
      };
      draw();
      box.onchange = e => { const el = e.target, k = el.dataset && el.dataset.k; if (k) { L.S[k] = el.value.trim(); L.save(); if (k === 'city') { L.S.lat = L.S.lon = null; L.S.prayerZone = ''; L.save(); } L.ui.applyLook(); } };
      box.onclick = async e => {
        const lk = e.target.closest('.look-opt[data-pick]'); if (lk) { L.S.look = lk.dataset.pick; L.save(); L.ui.applyLook(); draw(); return; }
        const lg = e.target.closest('[data-lang]'); if (lg) { L.i18n.set(lg.dataset.lang); draw(); return; }
        const id = e.target.id;
        if (id === 'sNext') {
          if (step === steps.length - 1) {
            L.S.setupDone = true; L.save(); box.hidden = true; box.innerHTML = ''; L.face.hudMode = false;
            L.weather.load(true); L.prayer.load(); done(); return;
          }
          step++; draw(); L.face.setEmotion(['happy', 'wink', 'thinking', 'happy', 'excited', 'shy', 'love'][step] || 'happy', 1800); L.sound.chirp('tap');
        }
        if (id === 'sBack') { step--; draw(); }
        if (id === 'btnPairSetup') { const d = await L.camera.scanQR(); const o = d && L.link.parsePair(d); if (o) { L.link.pair(o); L.ui.toast('Menyambung ke ' + (o.n || 'PC')); draw(); } else if (d) L.ui.toast('QR ini bukan QR Lekir Hub'); }
        if (id === 'btnPerms') {
          try { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }); s.getTracks().forEach(t => t.stop()); L.ui.toast('Terima kasih!'); L.face.setEmotion('love', 2000); }
          catch (er) { L.ui.toast('Kebenaran ditolak. Boleh benarkan kemudian di setting app.'); }
          if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
        }
        if (id === 'btnBattery2') L.native.openSettings('battery');
      };
    });
  }
  L.setup = setup;
})();
