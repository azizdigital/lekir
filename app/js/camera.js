/* Lekir · kamera: mata ikut muka, isyarat tangan, ambil gambar untuk "ini apa?", dan imbas QR. */
(function () {
  'use strict';
  const L = window.L;
  const video = L.$('cam');
  const canvas = document.createElement('canvas');
  let stream = null, vision = null, faceDet = null, gestDet = null, loop = 0, lastFaceW = 0, lastSeen = 0, tick = 0;
  let gestLast = '', gestCount = 0, gestFiredAt = 0; const owners = new Set();
  const LOCAL = new URL('vendor/mediapipe', document.baseURI).href;   // import() dalam skrip klasik ikut URL skrip, jadi guna URL mutlak
  const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35';
  const MODEL_FACE = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';
  const MODEL_GEST = 'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

  const C = L.camera = {
    running: () => !!stream,
    async start(owner = 'main') {
      owners.add(owner);
      if (stream || !navigator.mediaDevices) return !!stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
        video.srcObject = stream; await video.play().catch(() => {});
        if (L.S.camera || L.S.gestures) loadDetectors();
        clearInterval(loop); loop = setInterval(detect, 200);
        return true;
      } catch (e) {
        stream = null;
        if (e && e.name === 'NotAllowedError') L.emit('toast', 'Kamera tidak dibenarkan.');
        return false;
      }
    },
    stop(owner = 'main', force) {
      owners.delete(owner);
      if (!force && owners.size > 0) return;
      owners.clear(); clearInterval(loop); loop = 0;
      if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    },
    /* gambar JPEG base64 (tanpa prefix) untuk AI */
    frameB64(maxW = 768, quality = 0.75) {
      if (!stream || video.readyState < 2) return null;
      const vw = video.videoWidth || 640, vh = video.videoHeight || 480, s = Math.min(1, maxW / vw);
      canvas.width = Math.round(vw * s); canvas.height = Math.round(vh * s);
      const g = canvas.getContext('2d'); g.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', quality).split(',')[1];
    },
    async snapshot() {
      const had = !!stream; await C.start('snap');
      await L.sleep(had ? 50 : 700);
      L.sound.chirp('shutter');
      const b = C.frameB64(); C.stop('snap');
      return b;
    },
    /* imbas QR: tunjuk pratonton kamera, pulangkan teks */
    async scanQR(timeoutMs = 60000) {
      const ok = await C.start('qr'); if (!ok) return null;
      const box = L.$('qrScan'); box.classList.add('on');
      const pv = L.$('qrVideo'); pv.srcObject = stream; pv.play().catch(() => {});
      const t0 = Date.now();
      try {
        while (Date.now() - t0 < timeoutMs && box.classList.contains('on')) {
          await L.sleep(250);
          if (video.readyState < 2) continue;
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
    if (!stream || video.readyState < 2 || document.hidden || !vision || vision === 'loading') return;
    const t = performance.now(); tick++;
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
