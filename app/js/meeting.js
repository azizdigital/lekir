/* Lekir · rakam & transkrip mesyuarat.
   - Audio 16 kHz disimpan terus dalam fail phone (APK) sepanjang mesyuarat, jadi tiada yang hilang walaupun PC terputus.
   - Transkrip semasa mesyuarat: Whisper di Hub PC jika bersambung, atau Whisper DALAM PHONE (100% offline).
   - Selepas tamat: phone "kemas" transkrip (proses semula keseluruhan rakaman) bila PC tiada.
   - Bila PC bersambung: audio + transkrip dihantar ke Hub (disimpan di PC + minit mesyuarat),
     dan fail audio dalam phone dipadam hanya selepas Hub sahkan ia selamat. */
(function () {
  'use strict';
  const L = window.L;
  const RATE = 16000, LIVE_SEC = 30, UP_CHUNK = 160000, UP_WINDOW = 6;
  const PROMPT = 'Mesyuarat dalam Bahasa Melayu dan English.';
  const N = () => L.native;
  const hasFile = () => !!(N() && N().meetOpen);

  let stream = null, ctx = null, node = null, src = null, buf = [], cur = null, sendTimer = 0, liveBytes = [], liveLen = 0, liveOffset = 0, liveSeq = 0;
  let memChunks = [];                // web / desktop sahaja (tiada fail native)
  const jobs = {};                   // job whisper -> {id, kind}
  let uploading = null;

  /* ---------- simpanan senarai mesyuarat ---------- */
  const load = () => L.store.get('meetings2', []);
  /* simpan 40 terbaharu, tetapi JANGAN buang yang audionya belum selamat di PC (fail akan jadi yatim) */
  const save = list => { const keep = list.filter(m => m.status !== 'saved'), done = list.filter(m => m.status === 'saved'); L.store.set('meetings2', list.filter(m => m.status !== 'saved' || done.slice(-Math.max(0, 40 - keep.length)).includes(m))); };
  const get = id => load().find(m => m.id === id);
  function put(m) { const list = load(); const i = list.findIndex(x => x.id === m.id); if (i >= 0) list[i] = m; else list.push(m); save(list); L.emit('meetings', list); return m; }
  const hms = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
  function addSegs(m, segs) {
    const add = (segs || []).filter(s => s && s.text).map(s => ({ start: +s.start || 0, end: +s.end || 0, time: s.time || hms(+s.start || 0), text: String(s.text).trim() }));
    m.segments = (m.segments || []).concat(add).sort((a, b) => a.start - b.start);
    return add;
  }

  /* ---------- Whisper dalam phone ---------- */
  const W = L.whisperLocal = {
    status() { try { return N() && N().whisperStatus ? JSON.parse(N().whisperStatus()) : null; } catch (e) { return null; } },
    ready(model) { const s = W.status(); return !!(s && s.lib && s.models && s.models[model || L.S.meetModel] && s.models[model || L.S.meetModel].ready); },
    supported() { const s = W.status(); return !!(s && s.lib); },
    download(model) { if (N() && N().whisperDownload) N().whisperDownload(model || L.S.meetModel); },
    remove(model) { return N() && N().whisperDeleteModel ? N().whisperDeleteModel(model) : false; },
    lang: () => L.S.meetLang || 'auto'
  };

  window.LekirNative.onWhisper = (type, json) => {
    let o = {}; try { o = JSON.parse(json); } catch (e) { return; }
    if (type === 'dl') { if (L.busy) { if (o.done || o.error) L.busy.clear('wdl'); else L.busy.set('wdl', 'Muat turun model transkrip', { pct: o.pct >= 0 ? o.pct : undefined }); } L.emit('whisperDl', o); if (o.done) L.ui.toast(L.t('Model transkrip sedia ✓')); else if (o.error) L.ui.toast(L.t('Muat turun model gagal: ') + o.error); return; }
    const j = jobs[o.job]; if (!j) return;
    const m = get(j.id); if (!m) { delete jobs[o.job]; return; }
    if (type === 'seg') {
      delete jobs[o.job];
      if (o.ok) { const add = addSegs(m, o.segments); put(m); if (cur && cur.id === m.id) L.emit('transcript', m.segments, add); }
    } else if (type === 'progress') {
      m.progress = o.pct; put(m); L.emit('meetings', load()); if (L.busy) { if (o.pct >= 100) L.busy.clear('refine'); else L.busy.set('refine', 'Kemas transkrip mesyuarat', { pct: o.pct }); }
    } else if (type === 'file') {
      delete jobs[o.job];
      if (o.ok && Array.isArray(o.segments) && o.segments.length) { m.segments = []; addSegs(m, o.segments); m.refined = true; }
      m.status = 'ready'; m.progress = null; put(m);
      if (L.busy) L.busy.clear('refine');   // berjaya, gagal atau dibatal: bar status mesti hilang
      if (N() && N().whisperRelease) N().whisperRelease();
      L.emit('transcript', m.segments, []);
      M.uploadPending();
    }
  };

  function liveToPhone(bytes) {
    liveBytes.push(bytes); liveLen += bytes.length;
    if (liveLen < LIVE_SEC * RATE * 2) return;
    flushLive();
  }
  function flushLive() {
    if (!liveLen || !cur) return;
    const all = new Uint8Array(liveLen); let o = 0; liveBytes.forEach(b => { all.set(b, o); o += b.length; });
    const off = liveOffset; liveOffset += liveLen / 2 / RATE; liveBytes = []; liveLen = 0;
    if (all.length < RATE) return;
    if (!W.ready()) return;
    const job = `${cur.id}:live:${liveSeq++}`; jobs[job] = { id: cur.id, kind: 'live' };
    N().whisperChunk(job, L.b64FromBytes(all), off, L.S.meetModel, W.lang(), PROMPT);
  }

  /* ---------- rakaman ---------- */
  function flush() {
    if (!buf.length || !cur) return;
    const pcm = new Int16Array(buf); buf = [];
    const bytes = new Uint8Array(pcm.buffer), b64 = L.b64FromBytes(bytes);
    if (hasFile()) { if (N().meetAppend(cur.id, b64) === false && !cur.diskWarned) { cur.diskWarned = true; L.ui.toast(L.t('Storan phone penuh: rakaman mesyuarat mungkin tidak lengkap'), 8000); L.diag && L.diag.mark('mesyuarat: gagal tulis audio'); } } else memChunks.push(bytes);
    cur.bytes = (cur.bytes || 0) + bytes.length;
    /* transkrip semasa: Hub jika sambungan masih utuh, jika tidak Whisper dalam phone */
    if (cur.mode === 'hub' && cur.hubOk && L.link.connected) L.link.send({ t: 'rec', op: 'chunk', id: cur.id, seq: cur.seq++, data: b64 });
    else {
      if (cur.mode === 'hub' && cur.hubOk) { cur.hubOk = false; liveOffset = (cur.bytes - bytes.length) / 2 / RATE; }
      liveToPhone(bytes);
    }
  }

  const M = L.meeting = {
    active: () => !!stream,
    startedAt: () => cur ? cur.startedAt : 0,
    current: () => cur,
    segments: () => cur ? ((get(cur.id) || {}).segments || []) : [],
    list: () => load().slice().reverse(),
    get,
    async start(title) {
      if (stream) return { ok: true };
      if (!(await L.ui.confirm(L.t('Mula rakam mesyuarat? Pastikan semua peserta tahu mesyuarat ini dirakam.'), false))) return { ok: false, error: L.t('Dibatalkan') };
      L.app.pauseListening('meeting');
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
      catch (e) { L.app.resumeListening('meeting'); return { ok: false, error: L.t('Mikrofon tidak dibenarkan') }; }
      const id = 'm-' + Date.now();
      const hubLive = L.link.connected && L.link.hubWhisper !== false;
      const mode = hubLive ? 'hub' : W.ready() ? 'phone' : 'record';
      cur = { id, title: title || L.t('Mesyuarat'), startedAt: Date.now(), mode, hubOk: mode === 'hub', seq: 0, bytes: 0, segments: [], status: 'recording', native: hasFile() };
      put(Object.assign({}, cur));
      if (hasFile()) N().meetOpen(id);
      memChunks = []; liveBytes = []; liveLen = 0; liveOffset = 0; liveSeq = 0; buf = [];
      if (mode === 'hub') L.link.send({ t: 'rec', op: 'start', id, title: cur.title, device: L.S.deviceName });
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      src = ctx.createMediaStreamSource(stream);
      const down = new L.Down16k(ctx.sampleRate);   // penapis low-pass yang sama dengan Mod Live (tanpanya bunyi desir masuk transkrip)
      node = ctx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = (ev) => {
        const ch = ev.inputBuffer.getChannelData(0);
        for (let i = 0; i < ch.length; i++) down.push(ch[i], buf);
      };
      src.connect(node); node.connect(ctx.destination);
      sendTimer = setInterval(flush, 5000);
      L.emit('meeting', 'start');
      const msg = mode === 'hub' ? 'Rakaman bermula; transkrip di PC.' : mode === 'phone' ? 'Rakaman bermula; transkrip offline dalam phone.' : 'Rakaman bermula; audio disimpan dalam phone. Transkrip dibuat kemudian.';
      return { ok: true, message: L.t(msg) };
    },
    async stop() {
      if (!stream) return { ok: true };
      flush(); clearInterval(sendTimer);
      try { node.disconnect(); src.disconnect(); ctx.close(); } catch (e) {}
      stream.getTracks().forEach(t => t.stop()); stream = null;
      if (L.native && L.native.audioRouteRefresh) try { L.native.audioRouteRefresh(); } catch (e) {}
      const m = Object.assign(get(cur.id) || {}, { endedAt: Date.now(), seconds: Math.round((cur.bytes || 0) / 2 / RATE), mode: cur.mode, hubOk: cur.hubOk, native: cur.native });
      if (!hasFile() && memChunks.length) {                   // web/desktop: simpan dalam IndexedDB
        const total = memChunks.reduce((n, b) => n + b.length, 0), all = new Uint8Array(total); let o = 0;
        memChunks.forEach(b => { all.set(b, o); o += b.length; }); memChunks = [];
        try { await L.sound.saveFile(m.id, new Blob([all])); } catch (e) { L.diag && L.diag.mark('mesyuarat: gagal simpan', e.message); L.ui.toast(L.t('Gagal simpan rakaman dalam pelayar')); }   // jangan biar jeda 'meeting' tersangkut
      }
      const finishedId = cur.id; cur = null;
      if (m.mode === 'hub' && m.hubOk && L.link.connected) {
        m.status = 'hub'; put(m);
        L.link.send({ t: 'rec', op: 'stop', id: m.id });   // Hub siapkan transkrip & balas recSaved
      } else {
        flushLiveRemainder(m);
        m.status = 'ready'; put(m);
        M.refine(finishedId, true);
      }
      L.emit('meeting', 'stop'); L.app.resumeListening('meeting');
      return { ok: true, minutes: Math.round((m.seconds || 0) / 60) };
    },

    /* kemas transkrip: proses semula keseluruhan rakaman dalam phone */
    refine(id, auto) {
      const m = get(id); if (!m) return false;
      if (!m.native) { M.uploadPending(); return false; }   // web/desktop: tiada whisper dalam peranti, terus hantar ke PC
      if (auto && L.S.meetRefine === false && (m.segments || []).length) { M.uploadPending(); return false; }
      if (!W.ready()) { M.uploadPending(); return false; }
      const job = `${id}:file:${Date.now()}`; jobs[job] = { id, kind: 'file' };
      m.status = 'refining'; m.progress = 0; put(m);
      N().whisperFile(job, id, L.S.meetModel, W.lang(), PROMPT);
      return true;
    },

    /* hantar rakaman yang belum selamat di PC */
    async uploadPending() {
      if (uploading || !L.link.connected) return;
      const m = load().find(x => ['ready', 'error'].includes(x.status) || (x.status === 'hub' && !x.hubOk));
      if (!m) return;
      if (L.S.meetSendToPc === false) return;
      uploading = m.id;
      try { await upload(m); } catch (e) { const x = get(m.id); if (x) { x.status = 'ready'; x.error = String(e.message || e); put(x); } }
      finally { uploading = null; }
      setTimeout(() => M.uploadPending(), 1500);
    },
    async remove(id) {
      if (hasFile()) N().meetDelete(id);
      save(load().filter(m => m.id !== id)); L.emit('meetings', load());
    },
    text(id) { const m = get(id); return m ? (m.segments || []).map(s => `[${s.time}] ${s.text}`).join('\n') : ''; }
  };

  function flushLiveRemainder(m) {
    if (!liveLen || !W.ready()) { liveBytes = []; liveLen = 0; return; }
    const all = new Uint8Array(liveLen); let o = 0; liveBytes.forEach(b => { all.set(b, o); o += b.length; });
    const off = liveOffset; liveBytes = []; liveLen = 0;
    if (all.length < RATE) return;
    const job = `${m.id}:live:${liveSeq++}`; jobs[job] = { id: m.id, kind: 'live' };
    N().whisperChunk(job, L.b64FromBytes(all), off, L.S.meetModel, W.lang(), PROMPT);
  }

  /* muat naik ke Hub dengan pengakuan (supaya tidak melimpah dan tidak hilang jika terputus) */
  function upload(m) {
    return new Promise(async (resolve, reject) => {
      let bytes = null, total = 0;
      if (m.native && hasFile()) total = N().meetSize(m.id);
      else { const blob = await L.sound.getFile(m.id); if (blob) { bytes = new Uint8Array(await blob.arrayBuffer()); total = bytes.length; } }
      if (!total || total < 0) { m.status = 'saved'; m.note = 'no-audio'; put(m); return resolve(); }
      m.status = 'uploading'; m.progress = 0; put(m);
      const n = Math.ceil(total / UP_CHUNK); let next = 0, acked = -1, done = false;
      const off = () => { L.off('hub:recAck', onAck); L.off('hub:recSaved', onSaved); L.off('link', onLink); clearTimeout(timer); };
      let timer = 0, stopSent = false;
      /* selepas semua audio diterima, Hub mungkin transkrip keseluruhan (lama): tunggu sehingga 30 minit */
      const waitSaved = () => { clearTimeout(timer); timer = setTimeout(() => { if (!done) { off(); reject(new Error('timeout')); } }, 30 * 60000); };
      const arm = () => { if (stopSent) return; clearTimeout(timer); timer = setTimeout(() => { if (!done) { off(); reject(new Error('timeout')); } }, 120000); };
      const sendMore = () => {
        while (next < n && next - acked <= UP_WINDOW) {
          const o = next * UP_CHUNK, len = Math.min(UP_CHUNK, total - o);
          const data = bytes ? L.b64FromBytes(bytes.subarray(o, o + len)) : N().meetRead(m.id, o, len);
          if (data == null) { off(); return reject(new Error('read')); }
          if (!L.link.send({ t: 'rec', op: 'chunk', id: m.id, seq: next, data })) { off(); return reject(new Error('link')); }
          next++;
        }
        if (acked >= n - 1 && !stopSent) stopSent = true, waitSaved(), L.link.send({ t: 'rec', op: 'stop', id: m.id, segments: (m.segments || []).length ? m.segments : null, seconds: m.seconds || Math.round(total / 2 / RATE), title: m.title, startedAt: m.startedAt });
      };
      const onAck = (msg) => {
        if (msg.id !== m.id) return;
        acked = Math.max(acked, msg.seq); arm();
        const x = get(m.id); if (x) { x.progress = Math.round((acked + 1) * 100 / n); put(x); }
        sendMore();
      };
      const onSaved = (msg) => {
        if (msg.id !== m.id) return;
        done = true; off();
        const x = get(m.id) || m;
        if (Array.isArray(msg.segments) && msg.segments.length && !(x.segments || []).length) addSegs(x, msg.segments);
        x.status = 'saved'; x.progress = null; x.pcFile = msg.file || ''; x.minutes = !!msg.minutes; put(x);
        if (hasFile() && x.native) N().meetDelete(x.id); else L.sound.saveFile && L.sound.saveFile(x.id, new Blob([]));   // padam selepas selamat di PC
        L.ui.toast(L.t('Mesyuarat disimpan di PC ✓'));
        L.emit('transcript', x.segments || [], []);
        resolve();
      };
      const onLink = (on) => { if (!on && !done) { off(); reject(new Error('link')); } };
      L.on('hub:recAck', onAck); L.on('hub:recSaved', onSaved); L.on('link', onLink);
      L.link.send({ t: 'rec', op: 'abort', id: m.id });          // buang rakaman separuh (jika ada) di PC
      L.link.send({ t: 'rec', op: 'start', id: m.id, title: m.title, device: L.S.deviceName, upload: true, startedAt: m.startedAt });
      arm(); sendMore();
    });
  }

  L.on('hub:transcript', (msg) => {
    if (!Array.isArray(msg.segments)) return;
    const m = get(msg.id); if (!m) return;
    const add = addSegs(m, msg.segments); put(m);
    L.emit('transcript', m.segments, add);
  });
  L.on('hub:recSaved', (msg) => {           // mod Hub biasa (bukan muat naik): Hub dah simpan
    const m = get(msg.id); if (!m || m.status !== 'hub') return;
    /* jangan padam audio phone jika Hub terlepas sebahagian (jurang / lebih pendek): hantar rakaman penuh */
    const short = msg.seconds != null && m.seconds && msg.seconds < m.seconds - 2;
    if (msg.complete === false || short) { m.status = 'ready'; m.hubOk = false; put(m); L.diag && L.diag.mark('mesyuarat: Hub tak lengkap, hantar semula', `${msg.seconds} / ${m.seconds} s`); setTimeout(() => M.uploadPending(), 1500); return; }
    m.status = 'saved'; m.pcFile = msg.file || ''; m.minutes = !!msg.minutes; put(m);
    if (hasFile() && m.native) N().meetDelete(m.id);
  });
  L.on('link', (on) => {
    /* sambungan Hub terputus semasa merakam: potongan yang dihantar mungkin hilang, jadi rakaman penuh akan dihantar semula nanti */
    if (!on && cur && cur.mode === 'hub' && cur.hubOk) { cur.hubOk = false; liveOffset = (cur.bytes || 0) / 2 / RATE; L.diag && L.diag.mark('mesyuarat: Hub terputus, transkrip diteruskan dalam phone'); }
    if (on) setTimeout(() => M.uploadPending(), 2500);
  });

  /* rakaman lama dari versi sebelum ini (IndexedDB) */
  const legacy = L.store.get('meetingsPending', []);
  if (legacy.length) { legacy.forEach(p => put({ id: p.id, title: p.title || 'Mesyuarat', startedAt: p.at, status: 'ready', segments: [], native: false })); L.store.set('meetingsPending', []); }
  /* mesyuarat yang terhenti di tengah (app ditutup) */
  load().filter(m => m.status === 'recording' || m.status === 'refining' || m.status === 'uploading').forEach(m => { m.status = 'ready'; m.progress = null; put(m); });
  /* mod Hub tanpa pengesahan (Hub ditutup/ranap selepas mesyuarat): hantar semula rakaman penuh */
  load().filter(m => m.status === 'hub' && Date.now() - (m.endedAt || 0) > 10 * 60000).forEach(m => { m.status = 'ready'; m.hubOk = false; put(m); });
  setInterval(() => { load().filter(m => m.status === 'hub' && Date.now() - (m.endedAt || 0) > 30 * 60000).forEach(m => { m.status = 'ready'; m.hubOk = false; put(m); M.uploadPending(); }); }, 5 * 60000);
})();
