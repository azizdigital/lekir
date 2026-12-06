/* Lekir · kamera depan & belakang: mata ikut muka, isyarat tangan, ambil gambar untuk "ini apa?", terjemah, imbas QR, Mod Live. */
(function () {
  'use strict';
  const L = window.L;
  const video = L.$('cam');
  const canvas = document.createElement('canvas');
  let stream = null, vision = null, faceDet = null, gestDet = null, loop = 0, lastFaceW = 0, lastSeen = 0, tick = 0;
  let gestLast = '', gestCount = 0, gestFiredAt = 0;
  const LOCAL = new URL('vendor/mediapipe', document.baseURI).href;   // import() dalam skrip klasik ikut URL skrip, jadi guna URL mutlak
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35';
  const MODEL_FACE = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
  const MODEL_GEST = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

  /* Setiap pengguna kamera (owner) minta arah sendiri: 'user' (depan) atau 'environment' (belakang).
     Yang terakhir minta menang; bila ia selesai, kamera kembali ke arah pengguna sebelumnya (biasanya depan). */
  const owners = new Map();
  let facing = 'user', opening = null, pref = null;
  const AUTO = { snap: 'environment', translate: 'environment', qr: 'environment' };   // automatik ikut ciri
  const want = () => { let f = 'user'; for (const v of owners.values()) f = v; return f; };
  async function open(f) {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    const base = { width: { ideal: 640 }, height: { ideal: 480 } };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: f === 'environment' ? { exact: 'environment' } : 'user' }, base), audio: false }); }
    catch (e) {
      if (e && e.name === 'NotAllowedError') throw e;
      stream = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { ideal: f } }, base), audio: false });
    }
    facing = f;
    video.srcObject = stream; await video.play().catch(() => {});
    document.querySelectorAll('video[data-cam]').forEach(v => { v.srcObject = stream; v.classList.toggle('mirror', f === 'user'); v.play().catch(() => {}); });
    lastSeen = 0; L.emit('camFacing', f);
  }
  async function sync() {
    while (opening) await opening.catch(() => {});
    if (!owners.size) return;
    const f = want(); if (stream && f === facing) return;
    opening = open(f); try { await opening; } finally { opening = null; }
    /* semua pengguna berhenti semasa kamera sedang dibuka: tutup semula (dulu kamera kekal hidup) */
    if (!owners.size && stream) { stream.getTracks().forEach(t => t.stop()); stream = null; clearInterval(loop); loop = 0; }
  }

  const C = L.camera = {
    running: () => !!stream,
    stream: () => stream,
    facing: () => facing,
    preferred: () => pref || facing,
    /* arahan suara "guna kamera belakang/depan": untuk gambar seterusnya, dan terus untuk Mod Live */
    async prefer(f) {
      pref = f;
      if (owners.has('live')) { owners.delete('live'); owners.set('live', f); await sync().catch(() => {}); await L.sleep(400); }
      L.emit('camFacing', f);
    },
    async start(owner = 'main', f) {
      f = f || (owner === 'main' ? 'user' : owner === 'live' ? (pref || 'user') : (AUTO[owner] || 'user'));
      owners.delete(owner); owners.set(owner, f);
      if (!navigator.mediaDevices) return false;
      try {
        await sync();
        if (!owners.has(owner)) return false;   // dihentikan semasa dibuka
        if (L.S.camera || L.S.gestures) loadDetectors();
        if (!loop) loop = setInterval(detect, 200);
        return !!stream;
      } catch (e) {
        owners.delete(owner);
        if (e && e.name === 'NotAllowedError') L.emit('toast', 'Kamera tidak dibenarkan.');
        if (!owners.size) C.stop(owner, true);
        return false;
      }
    },
    stop(owner = 'main', force) {
      owners.delete(owner);
      if (force || !owners.size) {
        owners.clear(); clearInterval(loop); loop = 0;
        if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
        if (owner === 'live') pref = null;
        return;
      }
      if (owner === 'live') pref = null;
      sync().catch(() => {});   // balik ke arah pengguna sebelumnya (depan untuk mata ikut muka)
    },
    /* butang tukar: tukar arah pengguna kamera yang sedang aktif */
    async flip() {
      if (!owners.size) return facing;
      const keys = [...owners.keys()], top = keys[keys.length - 1], f = owners.get(top) === 'user' ? 'environment' : 'user';
      owners.delete(top); owners.set(top, f);
      if (top === 'live') pref = f;
      await sync().catch(() => {});
      return facing;
    },
    /* gambar JPEG base64 (tanpa prefix) untuk AI */
    frameB64(maxW = 768, quality = 0.75) {
      if (!stream || video.readyState < 2) return null;
      const vw = video.videoWidth || 640, vh = video.videoHeight || 480, s = Math.min(1, maxW / vw);
      canvas.width = Math.round(vw * s); canvas.height = Math.round(vh * s);
      const g = canvas.getContext('2d'); g.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', quality).split(',')[1];
    },
    /* pratonton + tekan untuk ambil gambar. owner: 'snap' (ini apa) atau 'translate' */
    async snapshot(opts = {}) {
      const owner = opts.owner || 'snap', f = opts.facing || pref || AUTO[owner] || 'environment'; pref = owners.has('live') ? pref : null;
      const ok = await C.start(owner, f); if (!ok) return null;
      const box = L.$('camView'), pv = L.$('camVideo');
      L.$('camHint').textContent = L.t(opts.hint || 'Halakan kamera, kemudian tekan butang bulat');
      pv.srcObject = stream; pv.classList.toggle('mirror', facing === 'user'); pv.play().catch(() => {});
      box.classList.add('on');
      try {
        const how = await new Promise(res => {
          const t = setTimeout(() => res('timeout'), opts.timeoutMs || 60000);
          const done = r => { clearTimeout(t); L.off('camShot', done); res(r); };
          L.on('camShot', done);
        });
        if (how !== 'shot') return null;
        L.sound.chirp('shutter');
        return C.frameB64();
      } finally { box.classList.remove('on'); pv.srcObject = null; C.stop(owner); }
    },
    /* imbas QR: tunjuk pratonton kamera (belakang), pulangkan teks */
    async scanQR(timeoutMs = 60000) {
      const ok = await C.start('qr'); if (!ok) return null;
      const box = L.$('qrScan'); box.classList.add('on');
      const pv = L.$('qrVideo'); pv.srcObject = stream; pv.classList.toggle('mirror', facing === 'user'); pv.play().catch(() => {});
      const t0 = Date.now();
      try {
        while (Date.now() - t0 < timeoutMs && box.classList.contains('on')) {
          await L.sleep(250);
          if (!stream || video.readyState < 2) continue;
          const vw = video.videoWidth, vh = video.videoHeight, s = Math.min(1, 640 / vw);
          canvas.width = Math.round(vw * s); canvas.height = Math.round(vh * s);
          const g = canvas.getContext('2d'); g.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = g.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR && window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (code && code.data) { L.sound.chirp('done'); return code.data; }
        }
        return null;
      } finally { box.classList.remove('on'); pv.srcObject = null; C.stop('qr'); }
    }
  };

  async function loadDetectors() {
    if (vision) return;
    vision = 'loading';
    let mod = null, wasmBase = '', local = true;
    try { mod = await import(LOCAL + '/vision_bundle.mjs'); wasmBase = LOCAL + '/wasm'; }
    catch (e) { local = false; try { mod = await import(CDN + '/vision_bundle.mjs'); wasmBase = CDN + '/wasm'; } catch (e2) { vision = null; return; } }
    try {
      const fileset = await mod.FilesetResolver.forVisionTasks(wasmBase);
      faceDet = await mod.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: local ? LOCAL + '/models/blaze_face_short_range.tflite' : MODEL_FACE, delegate: 'CPU' },
        runningMode: 'VIDEO', minDetectionConfidence: 0.5
      });
      try {
        gestDet = await mod.GestureRecognizer.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: local ? LOCAL + '/models/gesture_recognizer.task' : MODEL_GEST, delegate: 'CPU' },
          runningMode: 'VIDEO', numHands: 1
        });
      } catch (e) { gestDet = null; }
      vision = mod;
    } catch (e) { console.warn('mediapipe', e); vision = null; }
  }

  function detect() {
    if (!stream || facing !== 'user' || video.readyState < 2 || document.hidden || !vision || vision === 'loading') return;
    const t = performance.now(); tick++;
    if (L.live && L.live.active && L.live.active() && tick % 5) return;   // Mod Live: kurangkan kerja kamera (CPU untuk audio); mata ikut muka & isyarat tangan: kamera depan sahaja
    /* jimat bateri: tiada muka lebih 30 s dan isyarat tangan mati → semak 1 kali sesaat sahaja */
    if (!L.S.gestures && (!lastSeen || t - lastSeen > 30000) && tick % 5) return;
    if (L.S.camera && faceDet && tick % 2 === 0) {
      let r; try { r = faceDet.detectForVideo(video, t); } catch (e) { return; }
      const det = r && r.detections && r.detections[0];
      if (det) {
        const b = det.boundingBox, vw = video.videoWidth || 640, vh = video.videoHeight || 480;
        const nx = (b.originX + b.width / 2) / vw, ny = (b.originY + b.height / 2) / vh;
        let lx = 1 - 2 * nx; if (L.S.mirror) lx = -lx;
        L.face.gaze.x = L.clamp(lx * 1.4, -1, 1); L.face.gaze.y = L.clamp((2 * ny - 1) * 1.2, -1, 1);
        if (lastSeen && t - lastSeen > 5 * 60000) L.emit('faceReturn');
        lastSeen = t; L.face.gaze.faceSeenAt = t;
        const fw = b.width / vw; if (fw > 0.55 && lastFaceW <= 0.55) L.emit('faceClose');
        lastFaceW = fw;
      }
    }
    if (L.S.gestures && gestDet && tick % 2 === 1) {
      let r; try { r = gestDet.recognizeForVideo(video, t); } catch (e) { return; }
      const g = r && r.gestures && r.gestures[0] && r.gestures[0][0];
      const name = g && g.score > 0.6 ? g.categoryName : 'None';
      if (name === gestLast) gestCount++; else { gestLast = name; gestCount = 1; }
      if (name !== 'None' && gestCount === 3 && t - gestFiredAt > 1500) { gestFiredAt = t; L.emit('gesture', name); }
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stream && video.paused) video.play().catch(() => {}); });
})();
