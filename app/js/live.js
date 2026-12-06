/* Lekir · Mod Live: sembang masa nyata dengan Gemini Live (suara masuk, suara keluar, boleh potong cakap). */
(function () {
  'use strict';
  const L = window.L;
  /* Penukar kadar ke 16 kHz dengan penapis low-pass (FIR windowed-sinc, potong 7 kHz).
     Dulu sampel dibuang terus tanpa penapis: bunyi desir/kasar berlipat masuk ke suara dan Gemini salah dengar bahasa. */
  const DOWN = `
class Down {
  constructor(rate){ this.ratio=rate/16000; this.acc=0; const N=this.N=Math.max(15,Math.round(this.ratio*12)|1), fc=7000/rate, m=(N-1)/2; this.h=new Float32Array(N); let s=0;
    for(let i=0;i<N;i++){ const x=i-m, w=0.42-0.5*Math.cos(2*Math.PI*i/(N-1))+0.08*Math.cos(4*Math.PI*i/(N-1)); const v=(x===0?2*fc:Math.sin(2*Math.PI*fc*x)/(Math.PI*x))*w; this.h[i]=v; s+=v; }
    for(let i=0;i<N;i++) this.h[i]/=s; this.r=new Float32Array(N); this.p=0; }
  push(x, out){ const r=this.r, N=this.N; r[this.p]=x; this.p=(this.p+1)%N; this.acc+=1;
    if(this.acc>=this.ratio){ this.acc-=this.ratio; let y=0, k=this.p; for(let i=0;i<N;i++){ y+=this.h[i]*r[k]; k=k+1===N?0:k+1; } y=Math.max(-1,Math.min(1,y)); out.push(y<0?y*0x8000:y*0x7FFF); } }
}`;
  const WORKLET = DOWN + `
class Cap extends AudioWorkletProcessor {
  constructor(){ super(); this.buf=[]; this.d=new Down(sampleRate); }
  process(inputs){
    const ch = inputs[0] && inputs[0][0]; if(!ch) return true;
    let sum=0;
    for(let i=0;i<ch.length;i++){ sum+=ch[i]*ch[i]; this.d.push(ch[i], this.buf); }
    if(this.buf.length>=640){ const out=new Int16Array(this.buf); this.buf=[]; this.port.postMessage({pcm:out.buffer, rms:Math.sqrt(sum/ch.length)}, [out.buffer]); }
    return true;
  }
}
registerProcessor('lekir-cap', Cap);`;
  /* untuk ujian mic dalam Settings dan laluan ScriptProcessor: penapis yang sama */
  L.Down16k = new Function(DOWN + '; return Down;')();

  /* sess: nombor sesi; pengendali soket/alat sesi lama diabaikan supaya tidak mengganggu sesi baharu */
  let sess = 0, workletCtx = null;
  const FOREIGN = /[\u0900-\u0dff\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]{2,}/, ASKED_LANG = /\b(cina|mandarin|chinese|tamil|hindi|jepun|japanese|korea|korean|thai|terjemah\w*|translate|translation)\b/i;
  let langFixed = false, dropBot = false, langFixes = 0;
  let ws = null, ac = null, micStream = null, node = null, src = null, analyser = null, outGain = null;
  let playEnd = 0, playHead = 0, sources = [], setupDone = false, lastActive = 0, idleTimer = 0, levelTimer = 0, startedAt = 0, videoTimer = 0, camOn = false, netTimer = 0;
  let userText = '', botText = '', state = 'closed';

  /* Model 2.5 native audio "berfikir" dahulu secara lalai: itu punca jawapan lambat 5-11 s. Matikan.
     3.1 Flash Live guna thinkingLevel (lalai minimal); 3.8 Live tidak terima tetapan berfikir langsung. */
  function thinking(model) {
    if (/2\.5/.test(model)) return { thinkingConfig: { thinkingBudget: 0 } };
    if (/3\.1-flash-live/.test(model)) return { thinkingConfig: { thinkingLevel: 'minimal' } };
    return {};
  }
  /* 3.8 Live: alat jadi tak segerak secara lalai; Lekir perlukan jawapan alat sebelum Gemini sambung bercakap */
  const decls = (model) => /3\.8/.test(model) ? L.tools.declarations().map(d => Object.assign({ behavior: 'BLOCKING' }, d)) : L.tools.declarations();
  /* Model audio teka bahasa sendiri: BM selalu disangka Parsi/Korea/Gujarat. Kunci bahasa jawapan. */
  const LANG_RULE = () => L.S.uiLang === 'en'
    ? '\nLANGUAGE RULE (strict): The owner is Malaysian and speaks English or Malaysian Malay. Reply in English by default; reply in Malaysian Malay only when the owner speaks Malay. NEVER reply in any other language (no Indonesian, Hindi, Gujarati, Arabic, Persian, Korean, Italian, Chinese) even if the audio sounds like it. If you are unsure what was said, say in English: "Sorry, I did not catch that. Could you say it again?"'
    : '\nLANGUAGE RULE (strict): The owner is Malaysian and speaks Malaysian Malay (Bahasa Melayu) or English, often mixed. YOU MUST REPLY IN MALAYSIAN MALAY by default; reply in English only when the owner clearly speaks English. NEVER reply in any other language (no Indonesian, Hindi, Gujarati, Arabic, Persian, Korean, Italian, Chinese) even if the audio sounds like it: assume unclear audio is Malay. If you are unsure what was said, say: "Maaf, saya tak dengar jelas. Boleh ulang?"';
  function setState(s, extra) { state = s; L.emit('live', s, extra); }
  /* ukur kelewatan: bila awak berhenti bercakap -> bila Gemini mula menjawab */
  const B = () => L.busy || { set() {}, clear() {}, flash() {} }, D = (e, d) => L.diag && L.diag.mark(e, d);
  let talking = false, quietSince = 0, userStop = 0, waitTimer = 0, connT0 = 0, firstAudio = true, sentBytes = 0;
  /* mic senyap: semasa Lekir bercakap, dan semasa alat panjang (Claude) sedang bekerja supaya Gemini tak menyampuk/membatalkan */
  let toolRunning = 0, toolCancelled = false;
  /* earbud aktif: suara Lekir di telinga, mic tak dengar dia, jadi boleh potong cakap seperti biasa */
  /* dialog pengesahan terbuka (emel, tutup PC): mic mesti hidup supaya "ya/tak" pemilik sampai */
  const confirming = () => !!(L.ui && L.ui.confirmOpen && L.ui.confirmOpen());
  const gated = () => (toolRunning > 0 && !confirming()) || (!L.S.liveBargeIn && !(L.earbud && L.earbud.active) && (sources.length > 0 || Date.now() - playEnd < 350));
  function onUserLevel(rms) {
    const now = Date.now();
    if (gated()) { talking = false; quietSince = 0; return; }
    if (rms > 0.04) {
      if (!talking && !sources.length) { talking = true; D('live: awak bercakap'); }
      quietSince = 0;
    } else if (talking) {
      if (!quietSince) quietSince = now;
      else if (now - quietSince > 700) {
        talking = false; userStop = quietSince; firstAudio = true;
        /* minta Gemini proses sekarang (jangan tunggu bunyi latar senyap) */
        try { if (ws && ws.readyState === 1 && setupDone) ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch (e) {}
        D('live: awak berhenti, tunggu Gemini');
        B().set('liveWait', 'Menunggu jawapan Gemini…'); B().clear('liveHear');
        clearTimeout(waitTimer);
        waitTimer = setTimeout(() => { if (userStop) { D('live: tiada jawapan 15 s'); B().clear('liveWait'); userStop = 0; } }, 15000);
      }
    }
  }
  let greeted = false;
  function onFirstAudio() {
    if (!firstAudio) return; firstAudio = false;
    if (!greeted) { greeted = true; D('live: suara pertama Gemini', ((Date.now() - connT0) / 1000).toFixed(1) + ' s selepas mula'); }
    clearTimeout(waitTimer); B().clear('liveWait');
    if (userStop) { const s = ((Date.now() - userStop) / 1000).toFixed(1); D('live: Gemini mula jawab', s + ' s'); B().flash('liveDone', `Gemini jawab dalam ${s} s`); userStop = 0; }
  }

  const LV = L.live = {
    state: () => state,
    active: () => state !== 'closed',
    available: () => !!(L.S.geminiKey && window.WebSocket && navigator.mediaDevices && L.online()),
    async start(opts = {}) {
      if (LV.active()) return;
      if (!L.S.geminiKey) { L.emit('liveError', 'nokey'); return; }
      const my = ++sess;
      setState('connecting'); userText = ''; botText = ''; langFixed = dropBot = false; langFixes = 0; setupDone = false;
      connT0 = Date.now(); sentBytes = 0; greeted = false; D('live: menyambung', L.S.liveModel); B().set('live', 'Menyambung ke Gemini…');
      /* hentikan suara mod biasa & jeda pemuatan model suara offline: CPU untuk audio Live */
      try { L.tts.stop(); if (L.native && L.native.voiceBusy) L.native.voiceBusy(true); } catch (e) {}
      try { ac = L.sound.unlock(); if (ac.state === 'suspended') await ac.resume(); } catch (e) {}
      const url = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(L.S.geminiKey);
      try { ws = new WebSocket(url); } catch (e) { fail('connect'); return; }
      const recent = L.brain.history().filter(m => L.brain.latinish(m.content)).slice(-8).map(m => `${m.role === 'user' ? 'Owner' : 'You'}: ${m.content.replace(/^\[\w+\]\s*/, '')}`).join('\n');
      ws.onopen = () => {
        if (my !== sess) return;
        D('live: soket terbuka', ((Date.now() - connT0) / 1000).toFixed(1) + ' s');
        const setup = {
          model: 'models/' + L.S.liveModel,
          generationConfig: Object.assign({ responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: L.persona ? L.persona.liveVoice() : (L.S.liveVoice || 'Charon') } } } }, thinking(L.S.liveModel)),
          systemInstruction: { parts: [{ text: L.brain.systemPrompt('live') + LANG_RULE() + (recent ? '\nRecent conversation:\n' + recent : '') + (opts.greeting ? '\nThe owner just called your name; greet briefly or answer.' : '') }] },
          tools: [{ functionDeclarations: decls(L.S.liveModel) }, { googleSearch: {} }],
          inputAudioTranscription: {}, outputAudioTranscription: {},
          /* kesan awak habis bercakap dengan cepat (jeda 500 ms) */
          realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_HIGH', endOfSpeechSensitivity: 'END_SENSITIVITY_HIGH', silenceDurationMs: 500, prefixPaddingMs: 200 } }
        };
        ws.send(JSON.stringify({ setup }));
      };
      ws.onmessage = async (ev) => {
        if (my !== sess) return;
        let data = ev.data;
        if (data instanceof Blob) data = await data.text();
        let msg; try { msg = JSON.parse(data); } catch (e) { return; }
        if (my !== sess) return;
        onMessage(msg, opts);
      };
      ws.onerror = () => {};
      ws.onclose = (ev) => {
        L.diag && L.diag.mark('live: ditutup', `kod ${ev.code} ${(ev.reason || '').slice(0, 120)}`);
        if (my !== sess) return;   // dihentikan dengan sengaja (stop) atau sesi lama: bukan ralat
        const reason = (ev.reason || '').toLowerCase();
        const wasSetup = setupDone;
        cleanup();
        if (!wasSetup || ev.code !== 1000) {
          const kind = /quota|exhaust|rate/.test(reason) ? 'quota' : /key|permission|unauth|api_key/.test(reason) ? 'key' : /model|not found|unsupported/.test(reason) ? 'model' : (wasSetup ? 'drop' : 'connect');
          if (kind !== 'drop' || !wasSetup) L.emit('liveError', kind, ev.reason);
        }
        setState('closed');
      };
    },
    stop() { sess++; if (ws) { try { ws.close(1000, 'bye'); } catch (e) {} } cleanup(); setState('closed'); },
    sendText(text) { if (ws && setupDone) ws.send(JSON.stringify({ realtimeInput: { text } })); },
    async sendFrame(force) {
      if (!ws || !setupDone) return false;
      if (!camOn) { camOn = true; const ok = await L.camera.start('live'); L.emit('liveCam', true); if (!ok) { camOn = false; L.emit('liveCam', false); return false; } await L.sleep(600); }
      const b = L.camera.frameB64(640, 0.7); if (!b) return false;
      ws.send(JSON.stringify({ realtimeInput: { video: { data: b, mimeType: 'image/jpeg' } } }));
      if (force) L.sound.chirp('shutter');
      return true;
    },
    videoOn: () => !!videoTimer,
    cameraOn: () => camOn,
    toggleVideo() {
      if (videoTimer) { clearInterval(videoTimer); videoTimer = 0; L.emit('liveVideo', false); return false; }
      LV.sendFrame(); videoTimer = setInterval(() => LV.sendFrame(), 1000); L.emit('liveVideo', true); return true;
    },
    interruptPlayback
  };

  function onMessage(msg, opts) {
    if (msg.setupComplete) { const s = ((Date.now() - connT0) / 1000).toFixed(1); D('live: sedia', s + ' s'); B().clear('live'); B().flash('liveOk', `Live sedia (${s} s)`, 1800); setupDone = true; startMic(); if (opts.firstText) LV.sendText(opts.firstText); return; }
    if (msg.goAway) { setTimeout(() => { if (LV.active() && !sources.length) LV.stop(); }, 500); }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) { dropBot = false; interruptPlayback(); botText = ''; D('live: dipotong (awak bercakap)'); }
      if (sc.inputTranscription && sc.inputTranscription.text) {
        userText += sc.inputTranscription.text; lastActive = Date.now();
        if (!talking && !userStop) B().set('liveHear', 'Gemini sedang dengar…', { noTime: true }); D('live: Gemini dengar', sc.inputTranscription.text);
        L.emit('liveHeard', userText.trim());
        if (state !== 'listening' && !sources.length) setState('listening');
      }
      if (sc.modelTurn && sc.modelTurn.parts) {
        if (!dropBot) for (const p of sc.modelTurn.parts) if (p.inlineData && p.inlineData.data) { onFirstAudio(); playPcm(p.inlineData.data); }   // dropBot: baki audio jawapan bahasa salah
        lastActive = Date.now();
      }
      if (sc.outputTranscription && sc.outputTranscription.text) {
        botText += sc.outputTranscription.text; L.emit('liveSaid', botText.trim(), userText.trim());
        /* Gemini mula bercakap Cina/Korea/Hindi walaupun peraturan bahasa: potong & minta ulang dalam BM/English (sekali setiap giliran) */
        if (!langFixed && langFixes < 3 && FOREIGN.test(botText) && !ASKED_LANG.test(userText)) {
          langFixed = true; langFixes++; dropBot = true; interruptPlayback(); D('live: bahasa lain, minta ulang', botText.trim().slice(0, 40)); botText = '';
          LV.sendText(L.S.uiLang === 'en' ? '(System: you answered in the wrong language. Repeat your last answer in English only.)' : '(Sistem: awak tersilap bahasa. Ulang jawapan tadi dalam Bahasa Melayu Malaysia sahaja.)');
        }
      }
      if (sc.turnComplete) {
        firstAudio = true; B().clear('liveHear'); D('live: giliran tamat', botText.trim().slice(0, 80));
        /* transkrip dalam tulisan lain (Gujarat, Korea…) ialah salah dengar: jangan simpan, nanti sesi seterusnya ikut bahasa itu */
        if (userText.trim() && L.brain.latinish(userText)) L.brain.note('user', userText.trim());
        if (botText.trim() && L.brain.latinish(botText)) L.brain.note('assistant', `[${guessEmotion(botText)}] ${botText.trim()}`);
        L.emit('liveTurn', userText.trim(), botText.trim(), guessEmotion(botText));
        userText = ''; botText = ''; langFixed = false; dropBot = false;
      }
    }
    if (msg.toolCall && msg.toolCall.functionCalls) runTools(msg.toolCall.functionCalls);
    if (msg.toolCallCancellation) { D('live: Gemini batalkan alat', (msg.toolCallCancellation.ids || []).join(',')); toolCancelled = true; }
  }
  async function runTools(calls) {
    L.emit('live', 'thinking'); const t0 = Date.now();
    const claude = calls.some(c => c.name === 'ask_claude');
    B().set('liveTool', claude ? 'Claude sedang bekerja…' : 'Menjalankan ' + calls.map(c => c.name).join(', ') + '…'); D('live: alat', calls.map(c => c.name).join(','));
    const my = sess, sock = ws;
    toolRunning++; toolCancelled = false;
    const responses = [];
    try {
      for (const c of calls) {
        const r = await L.tools.run(c.name, c.args || {}, { mode: 'live' });
        responses.push({ id: c.id, name: c.name, response: r && r.ok === false ? { error: r.error || 'failed' } : { result: r } });
      }
    } finally { if (my === sess) toolRunning = Math.max(0, toolRunning - 1); }
    if (my === sess && sock && sock === ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
    else if (claude) {   // sesi Live dah tutup: jangan hilang jawapan Claude, baca dengan suara biasa
      const a = responses.find(x => x.name === 'ask_claude'), t = a && a.response && a.response.result && a.response.result.answer;
      if (t) { L.ui.bubble && L.ui.bubble('', t); L.tts.speak(t); }
    }
    B().clear('liveTool'); D('live: alat siap', ((Date.now() - t0) / 1000).toFixed(1) + ' s' + (toolCancelled ? ' (Gemini dah batalkan)' : ''));
    lastActive = Date.now();
  }
  function guessEmotion(t) {
    t = (t || '').toLowerCase();
    if (/haha|hehe|lucu|kelakar/.test(t)) return 'laugh';
    if (/maaf|sedih|kesian|sorry/.test(t)) return 'sad';
    if (/wah|wow|hebat|tahniah|syabas/.test(t)) return 'excited';
    if (/hmm|entah|tak pasti/.test(t)) return 'thinking';
    return 'happy';
  }

  async function startMic() {
    const my = sess;
    let st;
    try {
      st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch (e) { if (my === sess) { L.emit('liveError', 'mic'); LV.stop(); } return; }
    if (my !== sess || !ws) { st.getTracks().forEach(t => t.stop()); return; }   // sesi dihentikan semasa menunggu mic
    micStream = st;
    src = ac.createMediaStreamSource(micStream);
    const onPcm = (buf) => {
      if (!ws || ws.readyState !== 1) return;
      /* speaker phone: semasa Lekir bercakap (+350 ms), hantar senyap supaya Gemini tak dengar suaranya sendiri */
      if (gated()) buf = new ArrayBuffer(buf.byteLength);
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: L.b64FromBytes(new Uint8Array(buf)), mimeType: 'audio/pcm;rate=16000' } } })); sentBytes += buf.byteLength;
    };
    try {
      /* modul worklet hanya boleh didaftar SEKALI bagi setiap AudioContext (kali kedua melontar ralat) */
      if (workletCtx !== ac) { const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })); try { await ac.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); } workletCtx = ac; }
      if (my !== sess) return;
      node = new AudioWorkletNode(ac, 'lekir-cap');
      node.port.onmessage = (e) => { onPcm(e.data.pcm); onUserLevel(e.data.rms); if (e.data.rms > 0.04) lastActive = Date.now(); };
      src.connect(node); D('live: mic sedia', ((Date.now() - connT0) / 1000).toFixed(1) + ' s selepas mula');
    } catch (e) {
      const sp = ac.createScriptProcessor(4096, 1, 1), down = new L.Down16k(ac.sampleRate); let out = [];
      sp.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) down.push(ch[i], out);
        let sq = 0; for (let i = 0; i < ch.length; i++) sq += ch[i] * ch[i]; onUserLevel(Math.sqrt(sq / ch.length));
        if (out.length >= 640) { const a = new Int16Array(out); out = []; onPcm(a.buffer); }
      };
      src.connect(sp); sp.connect(ac.destination); node = sp;
    }
    analyser = ac.createAnalyser(); analyser.fftSize = 512;
    outGain = ac.createGain(); outGain.connect(analyser); analyser.connect(ac.destination);
    startedAt = Date.now(); lastActive = Date.now();
    setState('listening');
    clearInterval(idleTimer);
    idleTimer = setInterval(() => {
      if (!sources.length && !toolRunning && Date.now() - lastActive > (L.S.liveIdleSec || 25) * 1000) LV.stop();   // jangan tutup semasa Claude bekerja
    }, 1000);
    const arr = new Uint8Array(analyser.fftSize);
    clearInterval(levelTimer);
    levelTimer = setInterval(() => {
      analyser.getByteTimeDomainData(arr); let s = 0;
      for (let i = 0; i < arr.length; i++) { const v = (arr[i] - 128) / 128; s += v * v; }
      L.face.level = Math.sqrt(s / arr.length);
    }, 50);
    /* internet perlahan: audio yang belum sempat dihantar bertimbun dalam WebSocket */
    let lagWarned = false;
    netTimer = setInterval(() => {
      const kb = ws ? Math.round(ws.bufferedAmount / 1024) : 0;
      if (kb > 48) { B().set('liveNet', `Internet perlahan: ${kb} KB audio belum dihantar`, { noTime: true }); if (!lagWarned) { lagWarned = true; D('live: audio tertunggak', kb + ' KB'); } }
      else if (lagWarned) { lagWarned = false; B().clear('liveNet'); D('live: audio lancar semula'); }
    }, 1000);
  }

  function playPcm(b64) {
    const u8 = L.bytesFromB64(b64), n = u8.length >> 1, f = new Float32Array(n), dv = new DataView(u8.buffer);
    for (let i = 0; i < n; i++) f[i] = dv.getInt16(i * 2, true) / 32768;
    const buf = ac.createBuffer(1, n, 24000); buf.copyToChannel(f, 0);
    const s = ac.createBufferSource(); s.buffer = buf; s.connect(outGain || ac.destination);
    const t = Math.max(ac.currentTime + 0.02, playHead);
    s.start(t); playHead = t + buf.duration;
    sources.push(s); L.face.talking = true;
    if (state !== 'speaking') setState('speaking');
    s.onended = () => {
      sources = sources.filter(x => x !== s);
      if (!sources.length) { playEnd = Date.now(); L.face.talking = false; L.face.level = 0; lastActive = Date.now(); if (LV.active()) setState('listening'); }
    };
  }
  function interruptPlayback() {
    sources.forEach(s => { try { s.stop(); } catch (e) {} }); sources = []; playHead = 0;
    L.face.talking = false; L.face.level = 0;
  }
  function cleanup() {
    toolRunning = 0;
    clearInterval(netTimer); clearTimeout(waitTimer); ['live', 'liveWait', 'liveHear', 'liveTool', 'liveNet'].forEach(k => B().clear(k)); talking = false; userStop = 0;
    if (connT0) { D('live: tamat', `${Math.round(sentBytes / 1024)} KB audio dihantar`); connT0 = 0; }
    try { if (L.native && L.native.voiceBusy) L.native.voiceBusy(false); } catch (e) {}
    clearInterval(idleTimer); clearInterval(levelTimer); clearInterval(videoTimer); videoTimer = 0; if (camOn) { camOn = false; L.camera.stop('live'); L.emit('liveCam', false); }
    interruptPlayback();
    try { node && node.disconnect(); src && src.disconnect(); analyser && analyser.disconnect(); outGain && outGain.disconnect(); } catch (e) {}
    analyser = outGain = null;
    if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
    node = src = null;
    if (startedAt) { L.usage('live', Math.max(1, Math.round((Date.now() - startedAt) / 60000))); startedAt = 0; }
    ws = null; setupDone = false;
  }
  function fail(kind) { cleanup(); L.emit('liveError', kind); setState('closed'); }
})();
