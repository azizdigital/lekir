/* Lekir · Mod Live: sembang masa nyata dengan Gemini Live (suara masuk, suara keluar, boleh potong cakap). */
(function () {
  'use strict';
  const L = window.L;
  const WORKLET = `
class Cap extends AudioWorkletProcessor {
  constructor(){ super(); this.buf=[]; this.ratio=sampleRate/16000; this.acc=0; }
  process(inputs){
    const ch = inputs[0] && inputs[0][0]; if(!ch) return true;
    let sum=0;
    for(let i=0;i<ch.length;i++){ sum+=ch[i]*ch[i]; this.acc+=1; if(this.acc>=this.ratio){ this.acc-=this.ratio; const s=Math.max(-1,Math.min(1,ch[i])); this.buf.push(s<0?s*0x8000:s*0x7FFF); } }
    if(this.buf.length>=640){ const out=new Int16Array(this.buf); this.buf=[]; this.port.postMessage({pcm:out.buffer, rms:Math.sqrt(sum/ch.length)}, [out.buffer]); }
    return true;
  }
}
registerProcessor('lekir-cap', Cap);`;

  let ws = null, ac = null, micStream = null, node = null, src = null, analyser = null, outGain = null;
  let playHead = 0, sources = [], setupDone = false, lastActive = 0, idleTimer = 0, levelTimer = 0, startedAt = 0, videoTimer = 0, camOn = false;
  let userText = '', botText = '', state = 'closed';

  function setState(s, extra) { state = s; L.emit('live', s, extra); }

  const LV = L.live = {
    state: () => state,
    active: () => state !== 'closed',
    available: () => !!(L.S.geminiKey && window.WebSocket && navigator.mediaDevices && L.online()),
    async start(opts = {}) {
      if (LV.active()) return;
      if (!L.S.geminiKey) { L.emit('liveError', 'nokey'); return; }
      setState('connecting'); userText = ''; botText = ''; setupDone = false;
      /* hentikan suara mod biasa & jeda pemuatan model suara offline: CPU untuk audio Live */
      try { L.tts.stop(); if (L.native && L.native.voiceBusy) L.native.voiceBusy(true); } catch (e) {}
      try { ac = L.sound.unlock(); if (ac.state === 'suspended') await ac.resume(); } catch (e) {}
      const url = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=' + encodeURIComponent(L.S.geminiKey);
      try { ws = new WebSocket(url); } catch (e) { fail('connect'); return; }
      const recent = L.brain.history().slice(-8).map(m => `${m.role === 'user' ? 'Owner' : 'You'}: ${m.content.replace(/^\[\w+\]\s*/, '')}`).join('\n');
      ws.onopen = () => {
        const setup = {
          model: 'models/' + L.S.liveModel,
          generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: L.persona ? L.persona.liveVoice() : (L.S.liveVoice || 'Charon') } } } },
          systemInstruction: { parts: [{ text: L.brain.systemPrompt('live') + (recent ? '\nRecent conversation:\n' + recent : '') + (opts.greeting ? '\nThe owner just called your name; greet briefly or answer.' : '') }] },
          tools: [{ functionDeclarations: L.tools.declarations() }, { googleSearch: {} }],
          inputAudioTranscription: {}, outputAudioTranscription: {}
        };
        ws.send(JSON.stringify({ setup }));
      };
      ws.onmessage = async (ev) => {
        let data = ev.data;
        if (data instanceof Blob) data = await data.text();
        let msg; try { msg = JSON.parse(data); } catch (e) { return; }
        onMessage(msg, opts);
      };
      ws.onerror = () => {};
      ws.onclose = (ev) => {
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
    stop() { if (ws) { try { ws.close(1000, 'bye'); } catch (e) {} } cleanup(); setState('closed'); },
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
    if (msg.setupComplete) { setupDone = true; startMic(); if (opts.firstText) LV.sendText(opts.firstText); return; }
    if (msg.goAway) { setTimeout(() => { if (LV.active() && !sources.length) LV.stop(); }, 500); }
    const sc = msg.serverContent;
    if (sc) {
      if (sc.interrupted) { interruptPlayback(); botText = ''; }
      if (sc.inputTranscription && sc.inputTranscription.text) {
        userText += sc.inputTranscription.text; lastActive = Date.now();
        L.emit('liveHeard', userText.trim());
        if (state !== 'listening' && !sources.length) setState('listening');
      }
      if (sc.modelTurn && sc.modelTurn.parts) {
        for (const p of sc.modelTurn.parts) if (p.inlineData && p.inlineData.data) playPcm(p.inlineData.data);
        lastActive = Date.now();
      }
      if (sc.outputTranscription && sc.outputTranscription.text) {
        botText += sc.outputTranscription.text; L.emit('liveSaid', botText.trim(), userText.trim());
      }
      if (sc.turnComplete) {
        if (userText.trim()) L.brain.note('user', userText.trim());
        if (botText.trim()) L.brain.note('assistant', `[${guessEmotion(botText)}] ${botText.trim()}`);
        L.emit('liveTurn', userText.trim(), botText.trim(), guessEmotion(botText));
        userText = ''; botText = '';
      }
    }
    if (msg.toolCall && msg.toolCall.functionCalls) runTools(msg.toolCall.functionCalls);
  }
  async function runTools(calls) {
    L.emit('live', 'thinking');
    const responses = [];
    for (const c of calls) {
      const r = await L.tools.run(c.name, c.args || {}, { mode: 'live' });
      responses.push({ id: c.id, name: c.name, response: r && r.ok === false ? { error: r.error || 'failed' } : { result: r } });
    }
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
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
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch (e) { L.emit('liveError', 'mic'); LV.stop(); return; }
    src = ac.createMediaStreamSource(micStream);
    const onPcm = (buf) => {
      if (!ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({ realtimeInput: { audio: { data: L.b64FromBytes(new Uint8Array(buf)), mimeType: 'audio/pcm;rate=16000' } } }));
    };
    try {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await ac.audioWorklet.addModule(url);
      node = new AudioWorkletNode(ac, 'lekir-cap');
      node.port.onmessage = (e) => { onPcm(e.data.pcm); if (e.data.rms > 0.04) lastActive = Date.now(); };
      src.connect(node);
    } catch (e) {
      const sp = ac.createScriptProcessor(4096, 1, 1), ratio = ac.sampleRate / 16000; let acc = 0, out = [];
      sp.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) { acc++; if (acc >= ratio) { acc -= ratio; const s = Math.max(-1, Math.min(1, ch[i])); out.push(s < 0 ? s * 0x8000 : s * 0x7FFF); } }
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
      if (!sources.length && Date.now() - lastActive > (L.S.liveIdleSec || 25) * 1000) LV.stop();
    }, 1000);
    const arr = new Uint8Array(analyser.fftSize);
    clearInterval(levelTimer);
    levelTimer = setInterval(() => {
      analyser.getByteTimeDomainData(arr); let s = 0;
      for (let i = 0; i < arr.length; i++) { const v = (arr[i] - 128) / 128; s += v * v; }
      L.face.level = Math.sqrt(s / arr.length);
    }, 50);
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
      if (!sources.length) { L.face.talking = false; L.face.level = 0; lastActive = Date.now(); if (LV.active()) setState('listening'); }
    };
  }
  function interruptPlayback() {
    sources.forEach(s => { try { s.stop(); } catch (e) {} }); sources = []; playHead = 0;
    L.face.talking = false; L.face.level = 0;
  }
  function cleanup() {
    try { if (L.native && L.native.voiceBusy) L.native.voiceBusy(false); } catch (e) {}
    clearInterval(idleTimer); clearInterval(levelTimer); clearInterval(videoTimer); videoTimer = 0; if (camOn) { camOn = false; L.camera.stop('live'); L.emit('liveCam', false); }
    interruptPlayback();
    try { node && node.disconnect(); src && src.disconnect(); } catch (e) {}
    if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
    node = src = null;
    if (startedAt) { L.usage('live', Math.max(1, Math.round((Date.now() - startedAt) / 60000))); startedAt = 0; }
    ws = null; setupDone = false;
  }
  function fail(kind) { cleanup(); L.emit('liveError', kind); setState('closed'); }
})();
