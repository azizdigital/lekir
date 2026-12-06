/* Lekir · suara mod klasik: dengar (STT) dan cakap (TTS). Native dalam APK, Web Speech dalam browser. */
(function () {
  'use strict';
  const L = window.L;
  const WebRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const LANG_TAG = { ms: 'ms-MY', en: 'en-US', zh: 'zh-CN', ta: 'ta-IN', ar: 'ar-SA' };
  L.langTag = (code) => LANG_TAG[code] || code;

  /* ---------------- persona: gaya & suara asli ---------------- */
  const PERSONAS = {
    lekir: { voice: null, en: 'en_male', style: '' },
    british: {
      voice: 'Charon', en: 'en_male',
      style: 'Speaking style: a calm, formal assistant with a refined British manner. Polite, precise and composed, with understated dry wit. In English use British spelling and phrasing. Keep it brief and never gushing.',
      live: 'When you speak English, use a refined British (Received Pronunciation) accent and an unhurried, composed delivery.'
    },
    tactical: {
      voice: 'Kore', en: 'en_female',
      style: 'Speaking style: a sharp, efficient field assistant. Brisk, confident and direct; lead with the answer, like a short status report. No filler, no small talk unless the owner starts it.',
      live: 'Use a crisp, confident and fast-paced delivery.'
    }
  };
  L.persona = {
    key: () => PERSONAS[L.S.persona] ? L.S.persona : 'lekir',
    name() { const k = L.persona.key(); return k === 'british' ? (L.S.personaBritishName || 'British') : k === 'tactical' ? (L.S.personaTacticalName || 'Taktikal') : (L.S.botName || 'Lekir'); },
    liveVoice() { return PERSONAS[L.persona.key()].voice || L.S.liveVoice || 'Charon'; },
    enVoice() { return PERSONAS[L.persona.key()].en; },
    prompt(mode) {
      const k = L.persona.key(), p = PERSONAS[k]; if (k === 'lekir') return '';
      return [`Active persona: "${L.persona.name()}" (you are still ${L.S.botName || 'Lekir'}; introduce yourself by the persona name only if asked).`, p.style, mode === 'live' ? p.live : ''].filter(Boolean).join('\n');
    },
    /* beritahu APK suara mana untuk mod biasa (offline BM + English) */
    sync() { try { if (L.native && L.native.setVoice) L.native.setVoice(L.S.voiceEngine || 'lekir', L.persona.enVoice()); } catch (e) {} },
    offlineReady() { try { return !!(L.native && L.native.offlineVoice && L.native.offlineVoice()); } catch (e) { return false; } }
  };
  L.persona.sync();

  /* ---------------- STT ---------------- */
  let rec = null, token = 0, cur = null, nativeFinal = '', kwsFails = 0;
  /* wake word offline (sherpa-onnx dalam APK): dengar "Lekir" tanpa henti, tanpa internet, tanpa "beep" */
  const KWS_THR = { low: 0.30, mid: 0.22, high: 0.15 };
  const kwsAvail = (() => { let v = null; return () => { if (v === null) { try { v = !!(L.native && L.native.kwsAvailable && L.native.kwsAvailable()); } catch (e) { v = false; } } return v; }; })();
  const STT = L.stt = {
    available: !!(L.native || WebRec),
    active: () => !!cur,
    /* true bila wake word sedang guna enjin offline (dengar berterusan: pengawal "tersangkut 20 s" tak berkenaan) */
    continuous: () => !!(cur && cur.kws),
    kwsAvailable: kwsAvail,
    kwsThreshold: () => KWS_THR[L.S.wakeSens] || KWS_THR.mid,
    wakeEngine() {
      if (!kwsAvail() || L.S.wakeEngine === 'google' || kwsFails >= 3) return 'google';
      if (L.normalize(L.S.botName || 'Lekir').replace(/\s/g, '') !== 'lekir') return 'google';   // model hanya kenal "Lekir"
      return 'offline';
    },
    start(opts) {
      STT.stop();
      const my = ++token; cur = Object.assign({ token: my }, opts);
      nativeFinal = '';
      if (L.native && opts.purpose === 'wake' && STT.wakeEngine() === 'offline') {
        cur.kws = true;
        const onErr = cur.onError; cur.onError = (e) => { kwsFails++; L.diag && L.diag.mark('wake offline: ralat', e + ' (' + kwsFails + ')'); if (kwsFails >= 3) L.diag && L.diag.mark('wake offline: tukar ke Google untuk sesi ini'); onErr && onErr(e); };
        const onEnd = cur.onEnd; cur.onEnd = (t) => { if (t) kwsFails = 0; onEnd && onEnd(t); };
        try { L.native.kwsStart(my, L.S.wakeExtra || '', STT.kwsThreshold()); } catch (e) { fail(my, 'native'); }
        return my;
      }
      if (L.native) {
        try { L.native.startListening(opts.lang || L.S.lang, my, opts.purpose === 'wake', !!opts.preferOffline); }
        catch (e) { fail(my, 'native'); }
        return my;
      }
      if (!WebRec) { fail(my, 'unsupported'); return my; }
      try {
        rec = new WebRec();
        rec.lang = opts.lang || L.S.lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
        let fin = '';
        rec.onresult = (e) => {
          if (my !== token) return;
          let f = '', it = '';
          for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) f += r[0].transcript; else it += r[0].transcript; }
          fin = f; cur && cur.onPartial && cur.onPartial((f + ' ' + it).trim());
        };
        rec.onerror = (e) => { if (my === token) cur && cur.onError && cur.onError(e.error); };
        rec.onend = () => { if (my === token) end(my, fin.trim()); };
        rec.start();
      } catch (e) { fail(my, 'start-failed'); }
      return my;
    },
    stop() {
      token++;
      if (L.native) { try { L.native.stopListening(); } catch (e) {} }
      if (rec) { try { rec.abort(); } catch (e) {} rec = null; }
      /* pemanggil yang menunggu janji (contoh Terjemah) mesti dilepaskan, jika tidak jedanya kekal dan Lekir pekak */
      const c = cur; cur = null;
      if (c && c.onCancel) { try { c.onCancel(); } catch (e) {} }
    }
  };
  function end(my, text) { const c = cur; if (!c || c.token !== my) return; cur = null; rec = null; c.onEnd && c.onEnd(text); }
  function fail(my, err) { const c = cur; if (!c || c.token !== my) return; c.onError && c.onError(err); end(my, ''); }
  window.LekirNative.onSpeech = (type, text, tk) => {
    if (tk != null && Number(tk) !== token) return;
    if (!cur) return;
    if (type === 'partial') cur.onPartial && cur.onPartial(text || '');
    else if (type === 'final') nativeFinal = text || '';
    else if (type === 'error') cur.onError && cur.onError(text || 'unknown');
    else if (type === 'end') end(token, nativeFinal);
  };

  /* ---------------- wake word ---------------- */
  L.wake = {
    find(text) {
      const name = L.normalize(L.S.botName).replace(/\s/g, '');
      if (!name) return -1;
      const words = L.normalize(text).split(' ');
      const tol = name.length >= 7 ? 2 : name.length >= 4 ? 1 : 0;
      for (let i = 0; i < words.length; i++) {
        if (L.lev(words[i], name) <= tol) return i + 1;
        if (i + 1 < words.length && L.lev(words[i] + words[i + 1], name) <= tol) return i + 2;
      }
      return -1;
    },
    rest(text, idx) { return text.trim().split(/\s+/).slice(idx).join(' ').trim(); }
  };

  /* ---------------- TTS ---------------- */
  let speakResolve = null, speakId = 0, stopFlag = false, webGen = 0;
  const VNAME = { ms: 'Bahasa Melayu', en_male: 'English (lelaki)', en_female: 'English (perempuan)' };
  window.LekirNative.onTts = (type, id) => {
    /* suara offline sedang dimuat di latar: tunjuk di bar status */
    if (type === 'loading') { L.busy && L.busy.set('voice-' + id, `Memuat suara offline ${VNAME[id] || id}…`); L.diag && L.diag.mark('suara: muat', id); return; }
    if (type === 'ready' || type === 'loadfail') { L.busy && L.busy.clear('voice-' + id); L.diag && L.diag.mark('suara: ' + (type === 'ready' ? 'sedia' : 'gagal'), id); if (type === 'ready') L.busy && L.busy.flash('voice-ok', `Suara offline ${VNAME[id] || id} sedia`, 1800); return; }
    if (type === 'start') L.diag && L.diag.mark('suara: mula', 'offline');
    if ((type === 'end' || type === 'error') && speakResolve && Number(id) === speakId) { const r = speakResolve; speakResolve = null; r(); }
  };
  const voices = () => { try { return window.speechSynthesis ? speechSynthesis.getVoices() : []; } catch (e) { return []; } };
  function pickVoice(lang) {
    const vs = voices(); if (!vs.length) return null;
    if (L.S.voiceURI && lang.startsWith(L.S.lang.slice(0, 2))) { const v = vs.find(v => v.voiceURI === L.S.voiceURI); if (v) return v; }
    const base = lang.slice(0, 2).toLowerCase(), pref = base === 'ms' ? ['ms', 'id', 'en'] : [base, 'en'];
    for (const p of pref) {
      const g = vs.find(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(p) && /google/i.test(v.name));
      if (g) return g;
      const a = vs.find(v => (v.lang || '').toLowerCase().replace('_', '-').startsWith(p));
      if (a) return a;
    }
    return null;
  }
  function chunks(text, max) {
    const parts = text.match(/[^.!?。！？]+[.!?。！？]*\s*/g) || [text], out = []; let buf = '';
    for (const p of parts) { if ((buf + p).length > max && buf) { out.push(buf.trim()); buf = ''; } buf += p; }
    if (buf.trim()) out.push(buf.trim());
    return out;
  }
  const TTS = L.tts = {
    speaking: false,
    voices,
    speak(text, opts = {}) {
      stopFlag = false;
      text = (text || '').trim(); if (!text) return Promise.resolve();
      text = text.replace(/\bLEKIR\b/g, 'Lekir');   // huruf besar dibaca huruf demi huruf oleh TTS
      const lang = opts.lang || (L.i18n && L.i18n.guess(text) === 'en' && /^ms/i.test(L.S.lang) ? 'en-US' : L.S.lang), rate = opts.rate || L.S.rate, pitch = opts.pitch || L.S.pitch;
      TTS.speaking = true; L.face.talking = true;
      const done = () => { TTS.speaking = false; L.face.talking = false; };
      if (L.native) {
        return new Promise(res => {
          /* ucapan sebelumnya dipotong: lepaskan pemanggilnya dahulu (jika tidak, `await speak()` lama tergantung selama-lamanya) */
          if (speakResolve) { const prev = speakResolve; speakResolve = null; prev(); }
          TTS.speaking = true; L.face.talking = true;
          speakId++; const my = speakId;
          speakResolve = () => { done(); res(); };
          try { L.native.speak(my, text, lang, rate, pitch); } catch (e) { speakResolve = null; done(); res(); }
          /* had masa: lepaskan JS DAN hentikan suara native supaya tiada suara lewat bertindih dengan perbualan seterusnya */
          setTimeout(() => { if (speakResolve && speakId === my) { const r = speakResolve; speakResolve = null; try { L.native.stopSpeaking(); } catch (e) {} r(); } }, 5000 + text.length * 130);
        });
      }
      if (!window.speechSynthesis) { done(); return Promise.resolve(); }
      return new Promise(resolve => {
        const synth = window.speechSynthesis; synth.cancel();
        const gen = ++webGen;   // rantaian ucapan lama berhenti bila ucapan baharu bermula
        const list = chunks(text, 160), voice = pickVoice(lang); let i = 0, fin = false;
        const finish = () => { if (!fin) { fin = true; done(); resolve(); } };
        const next = () => {
          if (i >= list.length || stopFlag || gen !== webGen) return finish();
          const u = new SpeechSynthesisUtterance(list[i++]);
          if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = lang;
          u.rate = rate; u.pitch = pitch;
          let fired = false; const go = () => { if (!fired) { fired = true; clearTimeout(g); next(); } };
          const g = setTimeout(go, 3000 + u.text.length * 110); u.onend = go; u.onerror = go; synth.speak(u);
        };
        next();
      });
    },
    stop() {
      stopFlag = true; TTS.speaking = false; L.face.talking = false;
      if (L.native) { try { L.native.stopSpeaking(); } catch (e) {} if (speakResolve) { const r = speakResolve; speakResolve = null; r(); } }
      else if (window.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e) {} }
    }
  };
})();
