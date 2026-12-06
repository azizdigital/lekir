/* Lekir · muka: dilukis pada <canvas>, 3 gaya (minimal, hud, pixel) dan 18 ekspresi. */
(function () {
  'use strict';
  const L = window.L;
  const cv = L.$('face'), ctx = cv.getContext('2d');
  const off = document.createElement('canvas'), octx = off.getContext('2d');
  let DPR = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    cv.width = off.width = Math.round(innerWidth * DPR);
    cv.height = off.height = Math.round(innerHeight * DPR);
  }
  addEventListener('resize', resize); resize();

  const LOOKS = {
    minimal: { color: '#33E6FF', bg: '#05070A' },
    hud: { color: '#8CFF1A', bg: '#020703' },   // hijau logo Lekir
    pixel: { color: '#7CFFB2', bg: '#120E22' }
  };
  const BASE = { w: 1, h: 1, hL: 1, hR: 1, r: 0.32, lookX: 0, lookY: 0, lidTop: 0, lidBot: 0, tilt: 0, scale: 1, offY: 0 };
  const EMO = {
    neutral: {}, listening: { w: 1.06, h: 1.1, r: 0.4 },
    thinking: { lookX: 0.7, lookY: -0.7, hR: 0.75, lidBot: 0.12 },
    happy: { h: 0.95, lidBot: 0.55, r: 0.45 }, laugh: { h: 0.9, lidBot: 0.62, r: 0.5, bounce: 1 },
    excited: { w: 1.1, h: 1.12, lidBot: 0.35, r: 0.45, bounce: 0.6 }, love: { shape: 'heart' },
    surprised: { w: 0.82, h: 1.22, r: 0.5 }, sad: { h: 0.85, lidTop: 0.28, tilt: -0.4, lookY: 0.4 },
    angry: { lidTop: 0.3, tilt: 0.5, h: 0.95 }, shy: { lookX: -0.6, lookY: 0.6, lidBot: 0.45, h: 0.85 },
    confused: { hL: 1.1, hR: 0.65, tilt: 0.15, lookX: 0.3 }, sleepy: { lidTop: 0.6, lidBot: 0.08, lookY: 0.3 },
    sleep: { h: 0.1, w: 1.05, r: 0.5, lookY: 0.5, zzz: 1 }, wink: { hR: 0.12, lidBot: 0.5, r: 0.45 },
    dizzy: { shape: 'spiral' }, annoyed: { shape: 'chevron' }, focus: { lookY: 0.65, lidTop: 0.35, h: 0.9 }
  };
  const PIX = {
    neutral: ['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......'],
    happy: ['.......', '...#...', '..###..', '.##.##.', '##...##', '#.....#', '.......'],
    listening: ['.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.'],
    thinking: ['...####', '...####', '...####', '...####', '.......', '.......', '.......'],
    sleep: ['.......', '.......', '.......', '.......', '#######', '.......', '.......'],
    sad: ['.......', '.......', '#######', '.#####.', '..###..', '.......', '.......'],
    surprised: ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'],
    love: ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...', '.......'],
    wink: ['.......', '.......', '.......', '#######', '.......', '.......', '.......'],
    angry: ['#......', '##.....', '###....', '#######', '#######', '.#####.', '.......']
  };
  PIX.laugh = PIX.excited = PIX.shy = PIX.happy; PIX.confused = PIX.thinking; PIX.sleepy = PIX.sleep;
  PIX.dizzy = PIX.surprised; PIX.annoyed = PIX.angry; PIX.focus = PIX.neutral;

  const F = L.face = {
    gaze: { x: 0, y: 0, nextRandom: 0, faceSeenAt: 0 },
    level: 0,             // tahap suara sebenar 0..1 (Mod Live)
    talking: false,
    thinkingDots: false,
    hudMode: false,       // muka kecil bila jam dipaparkan
    shift: { x: 0, y: 0 },
    transient: null,
    base: () => 'neutral',
    setEmotion(name, ms) { if (!EMO[name]) name = 'neutral'; F.transient = { name, until: performance.now() + (ms || 2500) }; },
    current() {
      if (F.transient && performance.now() < F.transient.until) return F.transient.name;
      F.transient = null; return F.base();
    },
    look() {
      let look = L.S.look;
      if (L.S.lookByTime) { const h = new Date().getHours(); look = (h >= 8 && h < 19) ? 'hud' : 'minimal'; }
      return LOOKS[look] ? look : 'minimal';
    },
    color() { return L.S.eyeColor || LOOKS[F.look()].color; },
    bg() { return LOOKS[F.look()].bg; },
    emotions: Object.keys(EMO)
  };

  const cur = Object.assign({}, BASE);
  let blink = 1, nextBlink = performance.now() + 2500, blinkPhase = 0, speechAmp = 0, speechTarget = 0, nextAmp = 0, lastFrame = 0;

  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r); c.arcTo(x + w, y + h, x + w - r, y + h, r); c.lineTo(x + r, y + h);
    c.arcTo(x, y + h, x, y + h - r, r); c.lineTo(x, y + r); c.arcTo(x, y, x + r, y, r); c.closePath();
  }
  function heart(c, cx, cy, s) {
    c.beginPath(); c.moveTo(cx, cy + s * 0.35);
    c.bezierCurveTo(cx - s * 0.95, cy - s * 0.25, cx - s * 0.45, cy - s * 0.95, cx, cy - s * 0.42);
    c.bezierCurveTo(cx + s * 0.45, cy - s * 0.95, cx + s * 0.95, cy - s * 0.25, cx, cy + s * 0.35); c.closePath();
  }

  function eyeMinimal(c, ex, ey, ew, eh, side, p, shape, t, col) {
    c.globalCompositeOperation = 'source-over'; c.fillStyle = col; c.strokeStyle = col;
    if (shape === 'heart') { heart(c, ex, ey + ew * 0.15, ew * (0.75 + 0.06 * Math.sin(t / 180))); c.fill(); return; }
    if (shape === 'spiral') {
      c.lineWidth = ew * 0.09; c.lineCap = 'round'; c.beginPath();
      for (let a = 0; a < Math.PI * 6; a += 0.15) { const r = (a / (Math.PI * 6)) * ew * 0.55, rot = t / 220 * side; const x = ex + Math.cos(a + rot) * r, y = ey + Math.sin(a + rot) * r; a === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke(); return;
    }
    if (shape === 'chevron') {
      const d = side < 0 ? 1 : -1; c.lineWidth = ew * 0.13; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      c.moveTo(ex - d * ew * 0.35, ey - ew * 0.35); c.lineTo(ex + d * ew * 0.3, ey); c.lineTo(ex - d * ew * 0.35, ey + ew * 0.35); c.stroke(); return;
    }
    const top = ey - eh / 2, bottom = ey + eh / 2;
    rr(c, ex - ew / 2, top, ew, eh, Math.min(ew, eh) * p.r); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000';
    if (p.lidTop > 0.01 || Math.abs(p.tilt) > 0.01) {
      const inner = -side, yAt = x => top + p.lidTop * eh + p.tilt * inner * ((x - ex) / (ew / 2)) * eh * 0.35;
      const Lx = ex - ew, Rx = ex + ew;
      c.beginPath(); c.moveTo(Lx, top - eh); c.lineTo(Rx, top - eh); c.lineTo(Rx, yAt(Rx)); c.lineTo(Lx, yAt(Lx)); c.closePath(); c.fill();
    }
    if (p.lidBot > 0.01) { const ry = eh * 0.6; c.beginPath(); c.ellipse(ex, bottom + ry - p.lidBot * eh, ew * 0.78, ry, 0, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = 'source-over';
  }

  function eyeHud(c, ex, ey, size, side, name, p, t, col) {
    const R = size / 2;
    c.save(); c.translate(ex, ey);
    c.strokeStyle = col; c.globalAlpha = 0.35; c.lineWidth = Math.max(1, R * 0.03);
    c.beginPath(); c.arc(0, 0, R * 0.94, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.7; c.setLineDash([R * 0.06, R * 0.1]); c.lineDashOffset = -t / 40 * side;
    c.beginPath(); c.arc(0, 0, R * 0.78, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.globalAlpha = 1; c.lineWidth = R * 0.06; c.lineCap = 'round';
    const a0 = t / 900 * side; c.beginPath(); c.arc(0, 0, R * 0.94, a0, a0 + Math.PI / 2); c.stroke();
    c.fillStyle = col;
    if (name === 'happy' || name === 'laugh' || name === 'excited' || name === 'love' || name === 'shy') {
      c.lineWidth = R * 0.16; c.beginPath(); c.moveTo(-R * 0.42, R * 0.18); c.quadraticCurveTo(0, -R * 0.38, R * 0.42, R * 0.18); c.stroke();
    } else if (name === 'sleep' || name === 'sleepy' || name === 'wink' && side > 0) {
      c.lineWidth = R * 0.13; c.beginPath(); c.moveTo(-R * 0.42, R * 0.08); c.lineTo(R * 0.42, R * 0.08); c.stroke();
    } else {
      if (name === 'listening') { c.lineWidth = R * 0.03; c.beginPath(); c.arc(0, 0, R * 0.6, 0, Math.PI * 2); c.stroke(); }
      const ir = R * (name === 'listening' ? 0.44 : name === 'surprised' ? 0.26 : 0.34) * (p.h > 0.5 ? 1 : 0.5);
      const ix = p.lookX * R * 0.28, iy = p.lookY * R * 0.28;
      c.beginPath(); c.arc(ix, iy, ir, 0, Math.PI * 2); c.fill();
      if (name === 'angry' || name === 'sad') {
        c.globalCompositeOperation = 'destination-out'; c.beginPath();
        const s = name === 'angry' ? -side : side; c.moveTo(-R, -R); c.lineTo(R, -R); c.lineTo(R, -R * 0.1 * s); c.lineTo(-R, R * 0.1 * s); c.closePath(); c.fill();
        c.globalCompositeOperation = 'source-over';
      }
    }
    c.restore();
  }

  function eyePixel(c, ex, ey, cell, name, col, side) {
    let pat = PIX[name] || PIX.neutral;
    if (name === 'wink' && side < 0) pat = PIX.happy;
    const gap = cell * 0.15, w = 7 * cell + 6 * gap, x0 = ex - w / 2, y0 = ey - w / 2;
    c.fillStyle = col;
    for (let r = 0; r < 7; r++) for (let k = 0; k < 7; k++) if (pat[r][k] === '#') c.fillRect(x0 + k * (cell + gap), y0 + r * (cell + gap), cell, cell);
  }

  function frame(t) {
    requestAnimationFrame(frame);
    /* jimat bateri: 45 fps bila bercakap/beremosi, 30 fps bila biasa, 15 fps bila tidur */
    const nm = F.current(), minDt = F.talking || (nm !== 'neutral' && nm !== 'sleep' && nm !== 'listening') ? 22 : nm === 'sleep' ? 66 : 33;
    const dt = t - lastFrame; if (dt < minDt) return; lastFrame = t;
    if (document.hidden) return;
    const k = 1 - Math.exp(-dt / 1000 * 11);
    const name = F.current(), emo = EMO[name], look = F.look(), col = F.color();
    const target = Object.assign({}, BASE, emo);
    target.lookX = ('lookX' in emo) ? emo.lookX : F.gaze.x;
    target.lookY = ('lookY' in emo) ? emo.lookY : F.gaze.y;
    if (F.hudMode) { target.scale = 0.42; target.offY = -0.3; }
    for (const key in BASE) cur[key] += (target[key] - cur[key]) * k;

    if (t > nextBlink && !emo.shape) { blinkPhase = t; nextBlink = t + 1800 + Math.random() * 4200; if (Math.random() < 0.18) nextBlink = t + 260; }
    const bt = t - blinkPhase; blink = Math.max(0.06, bt < 70 ? 1 - bt / 70 : bt < 150 ? (bt - 70) / 80 : 1);
    if (t > F.gaze.nextRandom && t - F.gaze.faceSeenAt > 4000) {
      if (Math.random() < 0.45) { F.gaze.x = 0; F.gaze.y = 0; } else { F.gaze.x = (Math.random() * 2 - 1) * 0.8; F.gaze.y = (Math.random() * 2 - 1) * 0.5; }
      F.gaze.nextRandom = t + 1500 + Math.random() * 3500;
    }
    if (F.talking) {
      if (F.level > 0.01) speechTarget = Math.min(1, F.level * 3.2);
      else if (t > nextAmp) { speechTarget = 0.25 + Math.random() * 0.75; nextAmp = t + 70 + Math.random() * 90; }
    } else speechTarget = 0;
    speechAmp += (speechTarget - speechAmp) * Math.min(1, dt / 60);

    document.body.style.background = F.bg();
    const W = cv.width, H = cv.height;
    octx.clearRect(0, 0, W, H);
    const U = Math.min(W, H * 1.8) * cur.scale;
    const gap = U * 0.34;
    const bounce = emo.bounce ? Math.abs(Math.sin(t / 110)) * U * 0.03 * emo.bounce : 0;
    const bob = F.talking ? Math.sin(t / 160) * U * 0.006 : 0;
    const breathe = Math.sin(t / 1400) * U * 0.004;
    const cx = W / 2 + cur.lookX * U * 0.07 + F.shift.x * DPR;
    const cy = H / 2 + cur.offY * H + cur.lookY * U * 0.05 - bounce + bob + breathe + F.shift.y * DPR;
    const ehBase = U * 0.22 * cur.h;

    for (const side of [-1, 1]) {
      const ex = cx + side * gap / 2;
      if (look === 'hud') eyeHud(octx, ex, cy, U * 0.27, side, name, { lookX: cur.lookX, lookY: cur.lookY, h: blink }, t, col);
      else if (look === 'pixel') eyePixel(octx, ex, cy, U * 0.028, name, col, side);
      else {
        const hf = side < 0 ? cur.hL : cur.hR;
        eyeMinimal(octx, ex, cy, U * 0.2 * cur.w, Math.max(ehBase * hf * blink, U * 0.012), side, cur, emo.shape, t, col);
      }
    }
    if (speechAmp > 0.02) {
      const mw = U * 0.07 * (0.8 + speechAmp * 0.4), mh = U * 0.012 + speechAmp * U * 0.045;
      octx.fillStyle = col;
      const my = cy + (look === 'hud' ? U * 0.2 : ehBase * 0.5 + U * 0.07);
      if (look === 'pixel') { const c = U * 0.028; octx.fillRect(cx - c * 2, my, c * 4, Math.max(c, mh)); }
      else { rr(octx, cx - mw / 2, my - mh / 2, mw, mh, mh / 2); octx.fill(); }
    }
    if (F.thinkingDots) {
      octx.fillStyle = col;
      for (let i = 0; i < 3; i++) {
        octx.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.sin(t / 200 - i * 0.9));
        octx.beginPath(); octx.arc(cx + (i - 1) * U * 0.045, cy + U * 0.19, U * 0.012, 0, Math.PI * 2); octx.fill();
      }
      octx.globalAlpha = 1;
    }
    if (emo.zzz) {
      octx.fillStyle = col;
      for (let i = 0; i < 3; i++) {
        const ph = ((t / 2200) + i / 3) % 1; octx.globalAlpha = Math.sin(ph * Math.PI);
        octx.font = `${Math.round(U * (0.04 + ph * 0.05))}px sans-serif`;
        octx.fillText('z', cx + gap / 2 + U * 0.12 + ph * U * 0.12, cy - U * 0.08 - ph * U * 0.18);
      }
      octx.globalAlpha = 1;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (look !== 'pixel') { ctx.shadowColor = col; ctx.shadowBlur = U * 0.05; }
    ctx.drawImage(off, 0, 0); ctx.restore();
  }
  requestAnimationFrame(frame);

  /* OLED: anjak sedikit setiap 2 minit supaya piksel tak "terbakar" */
  setInterval(() => {
    if (!L.S.oledShift) { F.shift.x = F.shift.y = 0; document.documentElement.style.setProperty('--shift-x', '0px'); document.documentElement.style.setProperty('--shift-y', '0px'); return; }
    F.shift.x = Math.round((Math.random() * 2 - 1) * 10);
    F.shift.y = Math.round((Math.random() * 2 - 1) * 8);
    document.documentElement.style.setProperty('--shift-x', F.shift.x + 'px');
    document.documentElement.style.setProperty('--shift-y', F.shift.y + 'px');
  }, 120000);
})();
