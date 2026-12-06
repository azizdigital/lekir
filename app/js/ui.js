/* Lekir · antara muka: skrin, sari kata, dialog, deck, jam, app, terjemah, mesyuarat, ingatan. */
(function () {
  'use strict';
  const L = window.L, $ = L.$;
  let toastTimer = 0, bubbleTimer = 0, controlsTimer = 0, confirmTimer = 0, confirmResolve = null, alarmItem = null, screen = 'home', deckPage = 0, meetSel = null;

  const U = L.ui = {
    screen: () => screen,
    toast(msg, ms = 3500) { const t = $('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.display = 'none', ms); },
    bubble(user, bot, holdMs) {
      if (user != null) $('userText').textContent = user;
      if (bot != null) $('botText').textContent = bot;
      $('bubble').classList.add('on'); clearTimeout(bubbleTimer);
      if (holdMs) bubbleTimer = setTimeout(U.hideBubble, holdMs);
    },
    hideBubble() { $('bubble').classList.remove('on'); },
    status(dot, text, live) {
      $('dot').className = dot || ''; $('modeText').textContent = text || '';
      $('modeChip').classList.toggle('live', !!live);
    },
    showControls() {
      $('controls').classList.add('on'); clearTimeout(controlsTimer);
      controlsTimer = setTimeout(() => { if ($('menu').hidden) $('controls').classList.remove('on'); }, 7000);
    },
    applyLook() {
      document.body.dataset.look = L.face.look();
      $('startLabel').textContent = `Tekan untuk bangunkan ${L.S.botName}`;
      $('typeInput').placeholder = `Taip mesej untuk ${L.S.botName}...`;
      document.title = L.S.botName;
      /* label gaya HUD: ikut bahasa & nama robot (dulu tetap 'ANDA ›' / 'LEKIR ›' dalam CSS) */
      $('userText').dataset.who = L.t('ANDA'); $('botText').dataset.who = String(L.S.botName || 'Lekir').toUpperCase();
      /* tema CSS ikut gaya semasa (gaya ikut masa) */
    },
    show(name) {
      if (name === 'qibla') { $('menu').hidden = true; L.qibla.open(); return; }
      if (name === 'settings' && L.settingsUI) { L.settingsUI.render(); }
      ['deck', 'translate', 'apps', 'meeting', 'memory', 'settings'].forEach(s => $('scr-' + s).classList.toggle('on', s === name));
      $('menu').hidden = true;
      screen = name;
      if (name === 'clock') { U.setHud(true); screen = 'home'; }
      if (name === 'home') U.setHud(false);
      if (name === 'deck') U.renderDeck();
      if (name === 'apps') U.renderApps();
      if (name === 'translate') U.renderTranslate();
      if (name === 'meeting') U.renderMeeting();
      if (name === 'memory') U.renderMemory();
      L.emit('screen', screen);
    },
    setHud(on) { L.face.hudMode = on; $('clockPanel').classList.toggle('on', on); if (on) U.renderClock(); },
    hud: () => L.face.hudMode,

    /* ---- dialog Ya/Tak (juga dengan suara dan isyarat ibu jari) ---- */
    confirm(text, speak) {
      return new Promise(resolve => {
        if (confirmResolve) confirmResolve(false);
        confirmResolve = resolve;
        /* tiada jawapan dalam 90 s: batal (jangan biar Lekir tunggu selama-lamanya) */
        clearTimeout(confirmTimer); const mine = resolve; confirmTimer = setTimeout(() => { if (confirmResolve === mine) U.answerConfirm(false); }, 90000);
        $('confirmText').textContent = text; $('confirm').hidden = false;
        L.emit('confirmOpen', text, speak);
      });
    },
    answerConfirm(ok) {
      clearTimeout(confirmTimer);
      if (!confirmResolve) return false;
      const r = confirmResolve; confirmResolve = null; $('confirm').hidden = true; r(!!ok);
      L.emit('confirmClose', ok); return true;
    },
    confirmOpen: () => !!confirmResolve,

    /* ---- alarm ---- */
    alarm(it) {
      alarmItem = it;
      $('alarmTitle').textContent = it.kind === 'timer' ? 'Masa tamat!' : L.fmtTime(new Date());
      $('alarmText').textContent = it.text || '';
      $('alarmSnooze').hidden = it.kind === 'timer';
      $('alarm').hidden = false; L.sound.ringStart('alarm');
      setTimeout(() => { if (alarmItem === it) U.stopAlarm(); }, 90000);
    },
    stopAlarm(snooze) {
      L.sound.ringStop(); $('alarm').hidden = true;
      if (snooze && alarmItem) L.tasks.add('alarm', { text: alarmItem.text, inMinutes: 5 });
      alarmItem = null;
      L.emit('alarmStop');   // wake word terus hidup semula (dulu tunggu pengawal 15 s)
    },
    alarmOn: () => !!alarmItem,

    /* ---- jam & solat ---- */
    renderClock() {
      const now = new Date();
      $('bigClock').textContent = L.fmtTime(now);
      $('bigDate').textContent = L.fmtDate(now) + (L.prayer.hijri ? ' · ' + L.prayer.hijri : '');
      const w = L.weather.now;
      $('weatherLine').textContent = w ? `${w.temp}°C · ${w.desc} · hujan ${w.rain}% · ${w.place}` : '';
      $('zoneLabel').textContent = L.t('Waktu solat') + (L.prayer.zone ? ' · ' + L.prayer.zone : '');
      $('zoneSrc').textContent = L.prayer.source === 'kira' ? 'Kiraan' : 'JAKIM';
      $('zoneSrc').title = L.prayer.source === 'kira' ? L.t('Kiraan dalam phone (kaedah JAKIM, beza 1-2 minit). Data rasmi dimuat bila ada internet.') : '';
      const nx = L.prayer.next(), cur = L.prayer.current();
      $('nextPrayer').textContent = nx ? `${nx.name} dalam ${L.fmtDur(nx.at - Date.now())}` : (L.prayer.ready ? 'Selesai untuk hari ini' : L.prayer.status === 'nocity' ? 'Pilih zon JAKIM di Settings' : 'Memuatkan…');
      $('prayerRows').innerHTML = L.prayer.today.filter(p => p.key !== 'imsak').map(p => {
        const cls = cur && p.key === cur.key ? 'now' : nx && p.key === nx.key ? 'next' : p.key === 'syuruk' ? 'muted' : '';
        return `<div class="prow ${cls}"><span>${L.esc(p.name)}</span><span>${L.fmtTime(new Date(p.at))}</span></div>`;
      }).join('');
      const items = L.tasks.todayList().slice(0, 3);
      $('nextItems').innerHTML = items.map(i => `<div class="item-chip"><span>${L.esc(i.text || i.kind)}</span><b>${L.fmtTime(new Date(i.at))}</b></div>`).join('');
      const p = L.tasks.pomodoro();
      $('pomoBox').hidden = !p;
      if (p) {
        const left = Math.max(0, p.endsAt - Date.now()), total = (p.phase === 'work' ? p.work : p.rest) * 60000;
        $('pomoPhase').textContent = `${p.phase === 'work' ? 'Fokus' : 'Rehat'} · pusingan ${p.round}/${p.rounds}`;
        $('pomoTime').textContent = `${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
        $('pomoFill').style.width = (100 - left / total * 100).toFixed(1) + '%';
      }
    },

    /* ---- deck ---- */
    renderDeck() {
      const data = L.deck.data(); deckPage = Math.min(deckPage, data.pages.length - 1);
      $('deckTabs').innerHTML = data.pages.map((p, i) => `<button class="tab ${i === deckPage ? 'on' : ''}" data-i="${i}">${L.esc(p.name)}</button>`).join('');
      $('deckHint').textContent = L.link.connected ? `Atau cakap: “${L.S.botName}, ${(data.pages[0].buttons[0] || {}).label || 'mute mic'}”` : 'Sambung Hub PC untuk butang PC';
      const page = data.pages[deckPage];
      $('deckGrid').innerHTML = page.buttons.map(b => `<button class="deck-btn ${b.state === 'on' ? 'on' : ''} ${b.state === 'red' ? 'red' : ''}" data-id="${L.esc(b.id)}">
        <svg viewBox="0 0 24 24"><path d="${L.deck.icons[b.icon] || L.deck.icons.app}"/></svg><span>${L.esc(b.label)}</span>${b.hold ? '<span class="tag">' + L.t('tahan') + '</span>' : ''}</button>`).join('');
    },

    /* ---- app ---- */
    renderApps() {
      const apps = (L.link.apps || window.LEKIR_APPS || []);
      $('appList').innerHTML = apps.map((a, i) => `<button class="app-card" data-i="${i}"><b>${L.esc(a.name)}</b><span>${L.esc(a.desc ? L.t(a.desc) : a.url)}</span></button>`).join('');
    },
    openApp(app) {
      $('appTitle').textContent = app.name; $('appFrame').src = app.url; $('appViewer').hidden = false;
      U.show('home'); L.emit('appOpen', app);
    },
    closeApp() { $('appViewer').hidden = true; $('appFrame').src = 'about:blank'; },
    playAudio(url, name) {
      $('audioTitle').textContent = decodeURIComponent(url.split('/').pop()).replace(/\.mp3$/, '');
      $('audioBar').hidden = false; L.face.setEmotion('love', 2500);
      L.app.pauseListening('audio');
      L.sound.playUrl(url, () => { $('audioBar').hidden = true; L.app.resumeListening('audio'); });
    },

    /* ---- terjemah ---- */
    renderTranslate() {
      const opts = Object.entries(L.translate.LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
      $('trFrom').innerHTML = opts; $('trTo').innerHTML = opts;
      $('trFrom').value = L.S.translateFrom; $('trTo').value = L.S.translateTo;
      $('trMode').textContent = L.online() ? 'Online · Gemini' : (L.translate.offlineAvailable() ? 'Offline · ML Kit' : 'Offline tidak tersedia');
      const SHORT = { ms: 'BM', en: 'English', zh: '中文', ta: 'தமிழ்', ar: 'العربية' };
      $('trLabelA').textContent = L.t('Saya:') + ' ' + SHORT[L.S.translateFrom];
      $('trLabelB').textContent = L.t('Dia:') + ' ' + SHORT[L.S.translateTo];
    },
    trAdd(who, from, src, to, out) {
      const div = document.createElement('div');
      div.innerHTML = `<div class="tr-card"><small>${L.esc(L.t(who))} · ${L.esc(L.t(L.translate.LANGS[from]))}</small><div class="t">${L.esc(src)}</div></div>
        <div class="tr-card out"><small>${L.esc(L.S.botName)} · ${L.esc(L.t(L.translate.LANGS[to]))}</small><div class="t">${L.esc(out.text)}</div>${out.roman ? `<div class="r">${L.esc(out.roman)}</div>` : ''}</div>`;
      $('trLog').appendChild(div); $('trLog').scrollTop = 1e6;
    },

    /* ---- mesyuarat ---- */
    renderMeeting() {
      const on = L.meeting.active(), cur = L.meeting.current(), W = L.whisperLocal;
      $('meetBtn').textContent = on ? 'Henti dan simpan' : 'Mula rakam';
      $('meetBtn').className = 'pill-btn' + (on ? ' danger' : '');
      let hint;
      if (on) hint = cur.mode === 'hub' && cur.hubOk ? 'Transkrip: Whisper di PC' : W.ready() ? 'Transkrip: dalam phone (offline)' : 'Rakam sahaja · transkrip kemudian';
      else hint = W && W.ready() ? 'Transkrip offline dalam phone ✓' : L.link.connected ? 'Offline · Whisper di PC' : (L.native ? 'Muat turun model di Settings untuk transkrip offline' : 'PC tak bersambung · audio disimpan dalam phone');
      $('meetHint').textContent = hint;
      const list = L.meeting.list();
      if (!meetSel || !list.some(m => m.id === meetSel)) meetSel = cur ? cur.id : (list[0] && list[0].id) || null;
      const sel = meetSel ? L.meeting.get(meetSel) : null;
      const segs = sel ? sel.segments || [] : [];
      $('meetLog').innerHTML = segs.map(s => `<div class="seg"><time>${L.esc(s.time || '')}</time><span>${L.esc(s.text)}</span></div>`).join('') || '<p class="note">Transkrip akan muncul di sini.</p>';
      const ST = {
        recording: ['● Merakam', 'warn'], refining: ['Mengemas transkrip', ''], ready: ['Menunggu PC', 'warn'], uploading: ['Menghantar ke PC', ''],
        hub: ['PC sedang memproses', ''], saved: ['Disimpan di PC ✓', 'ok'], error: ['Gagal', 'warn']
      };
      $('meetList').innerHTML = list.map(m => {
        const st = ST[m.status] || [m.status, ''], pct = m.progress != null ? ` ${m.progress}%` : '';
        const d = new Date(m.startedAt || Date.now()), mins = m.seconds ? Math.max(1, Math.round(m.seconds / 60)) + ' min' : '';
        const canRefine = m.native && W.ready() && ['ready', 'saved'].includes(m.status) && m.status !== 'saved';
        const canSend = ['ready', 'error'].includes(m.status) && L.link.connected;
        return `<div class="meet-item ${m.id === meetSel ? 'sel' : ''}" data-mid="${L.esc(m.id)}"><b>${L.esc(m.title || 'Mesyuarat')}</b>
          <span class="st">${L.esc(L.fmtDate(d))} ${L.esc(L.fmtTime(d))}${mins ? ' · ' + mins : ''} · ${(m.segments || []).length} ayat</span><br>
          <span class="st ${st[1]}">${L.esc(L.t(st[0]))}${pct}${m.refined ? ' · ' + L.esc(L.t('dikemas')) : ''}</span>
          <div class="acts">${m.status !== 'recording' ? `${canRefine ? '<button data-act="refine">Kemas semula</button>' : ''}${canSend ? '<button data-act="send">Hantar ke PC</button>' : ''}<button data-act="del" class="danger">Padam</button>` : ''}</div></div>`;
      }).join('') || '<p class="note">Belum ada rakaman.</p>';
    },

    /* ---- ingatan ---- */
    renderMemory() {
      $('memList').innerHTML = L.tasks.facts().map(f => `<div class="mem"><span>${L.esc(f.text)}${f.secret ? '<span class="secret">' + L.t('rahsia') + '</span>' : ''}</span><button data-forget="${L.esc(f.id)}">Padam</button></div>`).join('') || '<p class="note">Belum ada ingatan.</p>';
    }
  };

  /* ---------- pendengar acara ---------- */
  document.querySelectorAll('.back').forEach(b => b.addEventListener('click', () => U.show('home')));
  $('qiblaClose').addEventListener('click', () => L.qibla.close());
  $('menu').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) U.show(g.dataset.go); });
  $('deckTabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { deckPage = +t.dataset.i; U.renderDeck(); } });
  let holdTimer = 0, holdFired = false;
  $('deckGrid').addEventListener('pointerdown', e => {
    const b = e.target.closest('.deck-btn'); if (!b) return; holdFired = false;
    const btn = L.deck.all().find(x => x.id === b.dataset.id);
    if (btn && btn.hold) holdTimer = setTimeout(() => { holdFired = true; L.deck.press(btn); }, 700);
  });
  $('deckGrid').addEventListener('pointerup', e => {
    clearTimeout(holdTimer); const b = e.target.closest('.deck-btn'); if (!b || holdFired) return;
    const btn = L.deck.all().find(x => x.id === b.dataset.id); if (!btn) return;
    if (btn.hold) { U.toast('Tahan butang ini untuk guna'); return; }
    L.deck.press(btn);
  });
  $('appList').addEventListener('click', e => { const c = e.target.closest('.app-card'); if (c) U.openApp((L.link.apps || window.LEKIR_APPS)[+c.dataset.i]); });
  $('appClose').addEventListener('click', U.closeApp);
  $('audioStop').addEventListener('click', () => { L.sound.stopAudio(); $('audioBar').hidden = true; L.app.resumeListening('audio'); });
  $('confirmYes').addEventListener('click', () => U.answerConfirm(true));
  $('confirmNo').addEventListener('click', () => U.answerConfirm(false));
  $('alarmStop').addEventListener('click', () => U.stopAlarm(false));
  $('alarmSnooze').addEventListener('click', () => U.stopAlarm(true));
  $('qrCancel').addEventListener('click', () => $('qrScan').classList.remove('on'));
  $('camShutter').addEventListener('click', () => L.emit('camShot', 'shot'));
  $('camVideo').addEventListener('click', () => L.emit('camShot', 'shot'));
  $('camCancel').addEventListener('click', () => L.emit('camShot', 'cancel'));
  document.querySelectorAll('[data-flip]').forEach(b => b.addEventListener('click', async e => {
    e.stopPropagation(); const f = await L.camera.flip();
    U.toast(L.t(f === 'environment' ? 'Kamera belakang' : 'Kamera depan'), 1500);
  }));
  /* pratonton kecil semasa Mod Live guna kamera */
  const pip = () => { const on = L.live && L.live.active && L.live.active() && L.live.cameraOn && L.live.cameraOn(); $('camPip').hidden = !on; const v = $('camPipVideo'); if (on && v.srcObject !== L.camera.stream()) { v.srcObject = L.camera.stream(); v.classList.toggle('mirror', L.camera.facing() === 'user'); v.play().catch(() => {}); } if (!on) v.srcObject = null; };
  L.on('camFacing', pip); L.on('liveVideo', pip); L.on('liveCam', pip); L.on('live', pip);
  $('meetList').addEventListener('click', async e => {
    const it = e.target.closest('.meet-item'); if (!it) return;
    const id = it.dataset.mid, act = e.target.dataset && e.target.dataset.act;
    meetSel = id;
    if (act === 'refine') { if (!L.meeting.refine(id)) U.toast(L.t('Model transkrip belum dimuat turun')); }
    if (act === 'send') L.meeting.uploadPending();
    if (act === 'del') {
      const m = L.meeting.get(id);
      const q = m && m.status !== 'saved' ? 'Rakaman ini belum disimpan di PC. Padam juga?' : 'Padam rakaman ini dari phone?';
      if (await U.confirm(L.t(q))) await L.meeting.remove(id);
    }
    U.renderMeeting();
  });
  $('meetBtn').addEventListener('click', async () => { const r = L.meeting.active() ? await L.meeting.stop() : await L.meeting.start(); if (r && r.message) U.toast(r.message); U.renderMeeting(); });
  $('memForm').addEventListener('submit', e => { e.preventDefault(); const v = $('memInput').value.trim(); if (v) { L.tasks.remember(v, $('memSecret').checked); $('memInput').value = ''; $('memSecret').checked = false; U.renderMemory(); } });
  $('memList').addEventListener('click', e => { const b = e.target.closest('[data-forget]'); if (b) { L.tasks.forgetId(b.dataset.forget); U.renderMemory(); } });
  $('trSwap').addEventListener('click', () => { const a = L.S.translateFrom; L.S.translateFrom = L.S.translateTo; L.S.translateTo = a; L.save(); U.renderTranslate(); });
  $('trFrom').addEventListener('change', () => { L.S.translateFrom = $('trFrom').value; L.save(); U.renderTranslate(); });
  $('trTo').addEventListener('change', () => { L.S.translateTo = $('trTo').value; L.save(); U.renderTranslate(); });
  async function trTurn(mine) {
    const from = mine ? L.S.translateFrom : L.S.translateTo, to = mine ? L.S.translateTo : L.S.translateFrom;
    const btn = mine ? $('trTalkA') : $('trTalkB'); btn.classList.add('rec');
    L.app.pauseListening('translate');
    try {
      const said = await L.translate.listen(from);
      if (!said) { U.toast('Tak dengar. Cuba lagi.'); return; }
      const out = await L.translate.text(said, from, to);
      U.trAdd(mine ? 'Awak' : 'Dia', from, said, to, out);
      await L.tts.speak(out.text, { lang: L.langTag(to), rate: 0.95, pitch: 1 });
    } catch (e) { U.toast(e.message || 'Gagal terjemah'); }
    finally { btn.classList.remove('rec'); L.app.resumeListening('translate'); }
  }
  $('trTalkA').addEventListener('click', () => trTurn(true));
  $('trTalkB').addEventListener('click', () => trTurn(false));
  $('trCam').addEventListener('click', async () => {
    try { const t = await L.translate.camera(L.S.translateFrom); U.trAdd('Kamera', L.S.translateTo, '(teks dalam gambar)', L.S.translateFrom, { text: t }); L.tts.speak(t, { lang: L.langTag(L.S.translateFrom) }); }
    catch (e) { U.toast(e.message); }
  });
  L.on('transcript', () => { if (screen === 'meeting') U.renderMeeting(); });
  L.on('meeting', () => { if (screen === 'meeting') U.renderMeeting(); });
  L.on('meetings', () => { if (screen === 'meeting') U.renderMeeting(); });
  L.on('toast', (m) => U.toast(m));
  setInterval(() => { if (document.body.dataset.look !== L.face.look()) U.applyLook(); }, 60000);   // gaya ikut masa: tema CSS juga bertukar
  setInterval(() => {
    $('clockSmall').textContent = L.fmtTime(new Date());
    if (L.face.hudMode) U.renderClock();
    if (L.meeting.active()) { const s = Math.floor((Date.now() - L.meeting.startedAt()) / 1000); $('meetTime').textContent = `● ${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
    else $('meetTime').textContent = '';
  }, 1000);
  L.on('link', on => {
    const c = $('hubChip'); c.hidden = !L.S.hub.token && !L.electron; c.textContent = on ? `PC: ${L.link.hubName || L.S.hub.name}` : 'PC: terputus';
    if (screen === 'deck') U.renderDeck();
  });
})();
