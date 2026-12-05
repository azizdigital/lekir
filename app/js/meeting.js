/* Lekir · rakam mesyuarat: audio 16 kHz dihantar ke Hub PC, Whisper di PC transkrip secara offline. */
(function () {
  'use strict';
  const L = window.L;
  let stream = null, ctx = null, node = null, src = null, buf = [], id = null, seq = 0, sendTimer = 0, startedAt = 0, local = [];
  const segments = [];

  const M = L.meeting = {
    active: () => !!stream,
    startedAt: () => startedAt,
    segments: () => segments.slice(),
    async start(title) {
      if (stream) return { ok: true };
      if (!(await L.ui.confirm('Mula rakam mesyuarat? Pastikan semua peserta tahu mesyuarat ini dirakam.', false))) return { ok: false, error: 'Dibatalkan' };
      L.app.pauseListening('meeting');
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
      catch (e) { L.app.resumeListening('meeting'); return { ok: false, error: 'Mikrofon tidak dibenarkan' }; }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      src = ctx.createMediaStreamSource(stream);
      const ratio = ctx.sampleRate / 16000; let acc = 0;
      node = ctx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) { acc++; if (acc >= ratio) { acc -= ratio; const s = Math.max(-1, Math.min(1, ch[i])); buf.push(s < 0 ? s * 0x8000 : s * 0x7FFF); } }
      };
      src.connect(node); node.connect(ctx.destination);
      id = 'm-' + Date.now(); seq = 0; segments.length = 0; local = []; startedAt = Date.now();
      if (L.link.connected) L.link.send({ t: 'rec', op: 'start', id, title: title || 'Mesyuarat', device: L.S.deviceName });
      sendTimer = setInterval(flush, 5000);
      L.emit('meeting', 'start');
      return { ok: true, message: L.link.connected ? 'Rakaman bermula; transkrip di PC.' : 'Rakaman bermula; disimpan dalam phone sehingga PC bersambung.' };
    },
    async stop() {
      if (!stream) return { ok: true };
      flush(); clearInterval(sendTimer);
      try { node.disconnect(); src.disconnect(); ctx.close(); } catch (e) {}
      stream.getTracks().forEach(t => t.stop()); stream = null;
      if (L.link.connected) L.link.send({ t: 'rec', op: 'stop', id });
      else if (local.length) await saveLocal();
      L.emit('meeting', 'stop'); L.app.resumeListening('meeting');
      return { ok: true, minutes: Math.round((Date.now() - startedAt) / 60000) };
    },
    async uploadPending() {
      const list = L.store.get('meetingsPending', []);
      for (const p of list) {
        const blob = await L.sound.getFile(p.id); if (!blob) continue;
        const bytes = new Uint8Array(await blob.arrayBuffer());
        L.link.send({ t: 'rec', op: 'start', id: p.id, title: p.title, device: L.S.deviceName });
        for (let i = 0, s = 0; i < bytes.length; i += 160000, s++) L.link.send({ t: 'rec', op: 'chunk', id: p.id, seq: s, data: L.b64FromBytes(bytes.subarray(i, i + 160000)) });
        L.link.send({ t: 'rec', op: 'stop', id: p.id });
      }
      L.store.set('meetingsPending', []);
    }
  };
  function flush() {
    if (!buf.length) return;
    const pcm = new Int16Array(buf); buf = [];
    const bytes = new Uint8Array(pcm.buffer);
    if (L.link.connected) L.link.send({ t: 'rec', op: 'chunk', id, seq: seq++, data: L.b64FromBytes(bytes) });
    else local.push(bytes);
  }
  async function saveLocal() {
    const total = local.reduce((n, b) => n + b.length, 0), all = new Uint8Array(total); let o = 0;
    local.forEach(b => { all.set(b, o); o += b.length; }); local = [];
    await L.sound.saveFile(id, new Blob([all]));
    const list = L.store.get('meetingsPending', []); list.push({ id, title: 'Mesyuarat', at: startedAt }); L.store.set('meetingsPending', list);
  }
  L.on('hub:transcript', (msg) => { if (Array.isArray(msg.segments)) { msg.segments.forEach(s => segments.push(s)); L.emit('transcript', segments); } });
  L.on('link', (on) => { if (on && L.store.get('meetingsPending', []).length) M.uploadPending(); });
})();
