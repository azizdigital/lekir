/* Lekir · splash HUD "LEKIR OS" (±5 saat, bunyi boot, ketik untuk langkau).
   Berdiri sendiri: dipakai oleh app phone, muka desktop dan Hub PC.
   LekirSplash.play({ version, build, lines:[[label,value,state]], hello, mode:'boot'|'reboot', sound, color, ms }) -> Promise */
(function () {
  'use strict';
  const CSS = `
#lkSplash{position:fixed;inset:0;z-index:9999;background:#02070A;color:#CFFCF4;overflow:hidden;font-family:Rajdhani,"Segoe UI",Roboto,sans-serif;opacity:1;transition:opacity .45s;user-select:none;-webkit-user-select:none;cursor:pointer}
#lkSplash.hide{opacity:0;pointer-events:none}
#lkSplash canvas{position:absolute;inset:0;width:100%;height:100%}
#lkSplash .scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(140,255,26,.045) 0 1px,transparent 1px 3px);pointer-events:none;mix-blend-mode:screen}
#lkSplash .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.75));pointer-events:none}
#lkSplash .corner{position:absolute;width:26px;height:26px;border:2px solid var(--lk);opacity:.8}
#lkSplash .c1{top:14px;left:14px;border-right:0;border-bottom:0}#lkSplash .c2{top:14px;right:14px;border-left:0;border-bottom:0}
#lkSplash .c3{bottom:14px;left:14px;border-right:0;border-top:0}#lkSplash .c4{bottom:14px;right:14px;border-left:0;border-top:0}
#lkSplash .top{position:absolute;top:18px;left:0;right:0;text-align:center;letter-spacing:.35em}
#lkSplash .title{font-size:clamp(22px,5.2vmin,44px);font-weight:600;color:var(--lk);text-shadow:0 0 18px var(--lk)}
#lkSplash .acr{font-size:clamp(8px,1.9vmin,12px);letter-spacing:.28em;color:var(--lk);opacity:.85;margin:6px auto 0;max-width:92vw;line-height:1.5}
#lkSplash .ver{font-family:ui-monospace,Consolas,"Roboto Mono",monospace;font-size:clamp(10px,2.2vmin,14px);letter-spacing:.2em;opacity:.75;margin-top:2px}
#lkSplash .log{position:absolute;left:5vw;bottom:15vh;font-family:ui-monospace,Consolas,"Roboto Mono",monospace;font-size:clamp(9px,2.1vmin,13px);line-height:1.55;white-space:pre;color:#C9F7B8;text-shadow:0 0 6px rgba(140,255,26,.35)}
#lkSplash .log .ok{color:var(--lk)}#lkSplash .log .warn{color:#FFC857}#lkSplash .log .off{color:#6F8C93}
#lkSplash .bar{position:absolute;left:50%;transform:translateX(-50%);bottom:10vh;width:min(60vw,420px);height:4px;background:rgba(140,255,26,.15);border-radius:2px;overflow:hidden}
#lkSplash .bar i{display:block;height:100%;width:0;background:var(--lk);box-shadow:0 0 12px var(--lk)}
#lkSplash .pct{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(10vh + 9px);font-family:ui-monospace,Consolas,monospace;font-size:11px;letter-spacing:.2em;opacity:.7}
#lkSplash .credit{position:absolute;left:0;right:0;bottom:3.2vh;text-align:center;letter-spacing:.32em;font-size:clamp(11px,2.6vmin,17px);font-weight:600;color:#E9FFFB;opacity:0;transition:opacity .6s}
#lkSplash .credit b{color:var(--lk);text-shadow:0 0 14px var(--lk)}
#lkSplash .hello{position:absolute;left:0;right:0;top:70%;transform:translateY(-50%);text-align:center;font-size:clamp(14px,3.4vmin,24px);letter-spacing:.4em;color:var(--lk);opacity:0;transition:opacity .5s;text-shadow:0 0 14px var(--lk)}
#lkSplash .skip{position:absolute;right:22px;top:20px;font-size:10px;letter-spacing:.2em;opacity:.45}
#lkSplash .log.stack{left:50%;transform:translateX(-50%)}
@media (max-width:520px){#lkSplash .skip{top:auto;right:0;left:0;text-align:center;bottom:calc(3.2vh + 26px)}}
`;
  let busy = null;
  function fmtLine(l) {
    if (l.length === 1) return esc(l[0]);
    const [label, value, state] = l, dots = '.'.repeat(Math.max(2, 24 - label.length));
    return `> ${esc(label)} ${dots} <span class="${esc(state || 'ok')}">${esc(value)}</span>`;
  }

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- bunyi boot (disintesis, tiada fail) ---------- */
  function audio() {
    try {
      const AC = (window.L && window.L.sound && window.L.sound.unlock && window.L.sound.unlock()) || new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      return AC;
    } catch (e) { return null; }
  }
  function bootSound(AC, total, lineTimes, igniteAt) {
    if (!AC) return () => {};
    const t0 = AC.currentTime + 0.05, master = AC.createGain();
    master.gain.value = 0.9; master.connect(AC.destination);
    const nodes = [];
    /* dengung kuasa naik */
    const hum = AC.createOscillator(), hum2 = AC.createOscillator(), lp = AC.createBiquadFilter(), hg = AC.createGain();
    hum.type = 'sawtooth'; hum2.type = 'sine';
    hum.frequency.setValueAtTime(42, t0); hum.frequency.exponentialRampToValueAtTime(96, t0 + igniteAt);
    hum2.frequency.setValueAtTime(84, t0); hum2.frequency.exponentialRampToValueAtTime(192, t0 + igniteAt);
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(180, t0); lp.frequency.exponentialRampToValueAtTime(1400, t0 + igniteAt);
    hg.gain.setValueAtTime(0.0001, t0); hg.gain.exponentialRampToValueAtTime(0.16, t0 + 0.6); hg.gain.setValueAtTime(0.16, t0 + igniteAt - 0.2);
    hg.gain.exponentialRampToValueAtTime(0.0001, t0 + igniteAt + 0.5);
    hum.connect(lp); hum2.connect(lp); lp.connect(hg).connect(master);
    hum.start(t0); hum2.start(t0); hum.stop(t0 + igniteAt + 0.6); hum2.stop(t0 + igniteAt + 0.6); nodes.push(hum, hum2);
    /* detik setiap baris log */
    lineTimes.forEach((s, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = 'square'; o.frequency.value = 1500 + (i % 3) * 220;
      g.gain.setValueAtTime(0.0001, t0 + s); g.gain.exponentialRampToValueAtTime(0.05, t0 + s + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + 0.05);
      o.connect(g).connect(master); o.start(t0 + s); o.stop(t0 + s + 0.06); nodes.push(o);
    });
    /* whoosh + kord bila mata menyala */
    const len = Math.floor(AC.sampleRate * 0.9), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const nz = AC.createBufferSource(), bp = AC.createBiquadFilter(), ng = AC.createGain();
    nz.buffer = buf; bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t0 + igniteAt - 0.35); bp.frequency.exponentialRampToValueAtTime(5200, t0 + igniteAt + 0.4);
    ng.gain.setValueAtTime(0.0001, t0 + igniteAt - 0.35); ng.gain.exponentialRampToValueAtTime(0.32, t0 + igniteAt); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + igniteAt + 0.55);
    nz.connect(bp).connect(ng).connect(master); nz.start(t0 + igniteAt - 0.35); nodes.push(nz);
    [220, 330, 440, 554.37, 659.25].forEach((f, i) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f;
      const s = t0 + igniteAt + i * 0.03;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.09, s + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, s + 1.5);
      o.connect(g).connect(master); o.start(s); o.stop(s + 1.6); nodes.push(o);
    });
    /* bip "sedia" */
    [[1320, total - 0.75], [1760, total - 0.6]].forEach(([f, s]) => {
      const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + s); g.gain.exponentialRampToValueAtTime(0.12, t0 + s + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + s + 0.14);
      o.connect(g).connect(master); o.start(t0 + s); o.stop(t0 + s + 0.16); nodes.push(o);
    });
    return () => { try { master.gain.setTargetAtTime(0.0001, AC.currentTime, 0.05); nodes.forEach(n => { try { n.stop(AC.currentTime + 0.2); } catch (e) {} }); } catch (e) {} };
  }

  /* ---------- lukisan HUD ---------- */
  function draw(cv, color, getT, igniteAt, total, geo, logo) {
    const x = cv.getContext('2d'); let raf = 0, alive = true;
    const hex = color;
    function frame() {
      if (!alive) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
      if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = getT();
      /* kedudukan gelang dikira oleh layout() supaya tidak menindan tulisan */
      const cx = geo.cx || W / 2, cy = geo.cy || H / 2, R = geo.R || Math.min(W, H) * 0.25;
      x.clearRect(0, 0, W, H);
      /* grid */
      x.globalAlpha = 0.07; x.strokeStyle = hex; x.lineWidth = 1;
      for (let gx = (t * 12) % 40; gx < W; gx += 40) { x.beginPath(); x.moveTo(gx, 0); x.lineTo(gx, H); x.stroke(); }
      for (let gy = 0; gy < H; gy += 40) { x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); }
      x.globalAlpha = 1;
      const grow = Math.min(1, t / 1.2);
      x.save(); x.translate(cx, cy); x.shadowColor = hex; x.shadowBlur = 12; x.strokeStyle = hex;
      /* gelang */
      const rings = [[1.0, 2, 0.6, [R * 0.9, R * 0.15]], [0.86, 1, -1.1, [4, 8]], [0.74, 3, 0.35, [R * 0.5, R * 0.3]], [1.12, 1, -0.25, [2, 14]]];
      rings.forEach(([k, w, sp, dash], i) => {
        const on = Math.min(1, Math.max(0, (t - i * 0.25) / 0.6));
        if (!on) return;
        x.globalAlpha = 0.25 + 0.6 * on; x.lineWidth = w; x.setLineDash(dash);
        x.beginPath(); x.arc(0, 0, R * k * grow, t * sp, t * sp + Math.PI * 2 * on); x.stroke();
      });
      x.setLineDash([]);
      /* tanda darjah */
      x.globalAlpha = 0.6; x.lineWidth = 1;
      for (let i = 0; i < 72; i++) {
        const a = i / 72 * Math.PI * 2 + t * 0.08, r1 = R * 1.2, r2 = r1 + (i % 6 === 0 ? 10 : 4);
        if (i / 72 > grow) break;
        x.beginPath(); x.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); x.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); x.stroke();
      }
      /* radar */
      if (t < igniteAt + 0.4) {
        const a = t * 2.6, gr = x.createConicGradient ? x.createConicGradient(a, 0, 0) : null;
        if (gr) { gr.addColorStop(0, hex + '66'); gr.addColorStop(0.1, hex + '00'); gr.addColorStop(1, hex + '00'); x.save(); x.shadowBlur = 0; x.fillStyle = gr; x.globalAlpha = 0.9; x.beginPath(); x.arc(0, 0, R * 0.98 * grow, 0, Math.PI * 2); x.fill(); x.restore(); }
      }
      /* mata */
      const ig = Math.max(0, Math.min(1, (t - igniteAt) / 0.35));
      if (ig > 0 && logo && logo.complete && logo.naturalWidth) {
        /* logo Lekir menyala di tengah gelang */
        const flick = t - igniteAt < 0.35 ? (Math.random() > 0.3 ? 1 : 0.35) : 1;
        const sc = 0.82 + 0.18 * (1 - Math.pow(1 - ig, 3)), S = R * 1.72 * sc;
        x.save(); x.shadowColor = hex; x.shadowBlur = 40 * ig; x.globalAlpha = flick * ig;
        x.drawImage(logo, -S / 2, -S / 2, S, S); x.restore();
        const fl = Math.max(0, 1 - (t - igniteAt) / 0.6);
        if (fl > 0) {
          const bloom = x.createRadialGradient(0, 0, 0, 0, 0, R * 1.5);
          bloom.addColorStop(0, 'rgba(255,255,255,.85)'); bloom.addColorStop(0.25, hex + 'aa'); bloom.addColorStop(1, hex + '00');
          x.shadowBlur = 0; x.globalAlpha = fl * 0.5; x.fillStyle = bloom; x.beginPath(); x.arc(0, 0, R * 1.5, 0, Math.PI * 2); x.fill();
        }
      } else if (ig > 0) {
        const flick = t - igniteAt < 0.35 ? (Math.random() > 0.35 ? 1 : 0.3) : 1;
        const blink = (t - igniteAt > 1.0 && t - igniteAt < 1.12) ? 0.12 : 1;
        const ew = R * 0.3, eh = R * 0.42 * ig * blink, gap = R * 0.26, look = Math.sin((t - igniteAt) * 2.2) * R * 0.05 * (t - igniteAt > 0.5 ? 1 : 0);
        x.globalAlpha = flick; x.fillStyle = hex; x.shadowBlur = 30 + 20 * ig;
        [-1, 1].forEach(s => { x.beginPath(); (x.roundRect ? x.roundRect(s * gap - ew / 2 + look, -eh / 2, ew, Math.max(2, eh), ew * 0.3) : x.rect(s * gap - ew / 2 + look, -eh / 2, ew, Math.max(2, eh))); x.fill(); });
        /* kilat cahaya */
        const fl = Math.max(0, 1 - (t - igniteAt) / 0.6);
        if (fl > 0) {
          const bloom = x.createRadialGradient(0, 0, 0, 0, 0, R * 1.5);
          bloom.addColorStop(0, 'rgba(255,255,255,.9)'); bloom.addColorStop(0.25, hex + 'aa'); bloom.addColorStop(1, hex + '00');
          x.shadowBlur = 0; x.globalAlpha = fl * 0.55; x.fillStyle = bloom; x.beginPath(); x.arc(0, 0, R * 1.5, 0, Math.PI * 2); x.fill();
        }
      } else {
        /* titik tengah berdenyut */
        x.globalAlpha = 0.5 + 0.5 * Math.sin(t * 9); x.fillStyle = hex; x.beginPath(); x.arc(0, 0, 3, 0, Math.PI * 2); x.fill();
      }
      x.restore();
      /* gangguan permulaan */
      if (t < 0.5 && Math.random() > 0.6) { x.globalAlpha = 0.25; x.fillStyle = hex; x.fillRect(0, Math.random() * H, W, 2 + Math.random() * 6); x.globalAlpha = 1; }
      raf = requestAnimationFrame(frame);
    }
    frame();
    return () => { alive = false; cancelAnimationFrame(raf); };
  }

  function play(o = {}) {
    if (busy) return busy;
    const total = (o.ms || 5000) / 1000, igniteAt = total * 0.7;
    const color = o.color || '#8CFF1A';
    const lines = o.lines || [];
    busy = new Promise(resolve => {
      if (!document.getElementById('lkSplashCss')) { const st = el('style'); st.id = 'lkSplashCss'; st.textContent = CSS; document.head.appendChild(st); }
      let root = document.getElementById('lkSplash');
      if (root) root.remove();
      root = el('div'); root.id = 'lkSplash'; root.style.setProperty('--lk', color);
      root.setAttribute('role', 'img'); root.setAttribute('aria-label', `Lekir ${o.version || ''}. Designed by Aziz Mohamad.`);
      const cv = el('canvas'); root.appendChild(cv);
      root.appendChild(el('div', 'scan')); root.appendChild(el('div', 'vig'));
      ['c1', 'c2', 'c3', 'c4'].forEach(c => root.appendChild(el('div', 'corner ' + c)));
      root.appendChild(el('div', 'top', `<div class="title">LEKIR&nbsp;OS</div><div class="acr">LOGICAL ENGINE FOR KNOWLEDGE, INTELLIGENCE &amp; REASONING</div><div class="ver">VERSION ${esc(o.version || '1.0')}${o.build ? ' · BUILD ' + esc(o.build) : ''}</div>`));
      const log = el('div', 'log'); root.appendChild(log);
      const bar = el('div', 'bar', '<i></i>'); root.appendChild(bar); const pct = el('div', 'pct', '0%'); root.appendChild(pct);
      const hello = el('div', 'hello', esc(o.hello || 'SYSTEM READY')); root.appendChild(hello);
      root.appendChild(el('div', 'credit', 'DESIGNED BY <b>AZIZ MOHAMAD</b>'));
      root.appendChild(el('div', 'skip', 'TAP TO SKIP'));
      document.body.appendChild(root);

      const head = o.mode === 'reboot' ? ['> MEMORY CORE REBOOT REQUESTED', '> AUTHORIZATION ........ GRANTED'] : ['> BOOT SEQUENCE INITIATED'];
      const all = head.map(h => [h]).concat(lines.map(l => l)).concat([[o.mode === 'reboot' ? '> REBOOT COMPLETE' : '> ALL SYSTEMS OPERATIONAL']]);
      const span = igniteAt - 0.4, lineTimes = all.map((_, i) => 0.35 + i * (span - 0.35) / Math.max(1, all.length - 1));
      const start = performance.now(), T = () => (performance.now() - start) / 1000;
      let logo = null;
      if (o.logo) { logo = new Image(); logo.src = o.logo; }
      const geo = {};
      /* ukur saiz log penuh sekali (log bertambah baris demi baris) */
      log.style.visibility = 'hidden'; log.innerHTML = all.map(l => fmtLine(l)).join('\n');
      const logW = log.offsetWidth, logH = log.offsetHeight; log.innerHTML = ''; log.style.visibility = '';
      const topEl = root.querySelector('.top');
      function layout() {
        const W = root.clientWidth, H = root.clientHeight, gap = 14;
        const top = topEl.offsetTop + topEl.offsetHeight + gap, barTop = pct.offsetTop - gap;
        const helloH = 34, pad = Math.max(14, W * 0.04);
        let outer, cx, cy, side = false;
        if (W >= H * 1.05) {
          const rightStart = pad + logW + 28, areaW = W - rightStart - pad, areaH = barTop - top;
          if (areaW >= 170) {
            side = true; outer = Math.min(areaW / 2, areaH / 2); cx = rightStart + areaW / 2; cy = top + areaH / 2;
            log.classList.remove('stack'); log.style.left = pad + 'px'; log.style.top = top + 6 + 'px';
            hello.style.cssText += `;left:${pad}px;right:auto;text-align:left;transform:none;top:${top + 6 + logH + 16}px`;
          }
        }
        if (!side) {
          const avail = barTop - top - helloH - logH - 26;
          outer = Math.max(40, Math.min(W / 2 - pad, avail / 2)); cx = W / 2; cy = top + outer;
          log.classList.add('stack'); log.style.left = ''; log.style.top = (cy + outer + 8 + helloH + 10) + 'px';
          hello.style.cssText += `;left:0;right:0;text-align:center;transform:none;top:${cy + outer + 8}px`;
        }
        geo.cx = cx; geo.cy = cy; geo.R = Math.max(24, (outer - 14) / 1.2);
      }
      layout();
      window.addEventListener('resize', layout);
      const stopDraw = draw(cv, color, T, igniteAt, total, geo, logo);
      const stopSound = o.sound === false ? () => {} : bootSound(audio(), total, lineTimes, igniteAt);
      const shown = [];
      let done = false, tick = 0;
      const fmt = l => fmtLine(l);
      const step = () => {
        const t = T();
        all.forEach((l, i) => { if (!shown[i] && t >= lineTimes[i]) { shown[i] = true; log.innerHTML = all.filter((_, j) => shown[j]).map(fmt).join('\n'); } });
        const p = Math.min(100, Math.round(t / (igniteAt + 0.2) * 100));
        bar.firstChild.style.width = p + '%'; pct.textContent = p + '%';
        if (t > igniteAt * 0.55) root.querySelector('.credit').style.opacity = 1;
        if (t > igniteAt + 0.5) hello.style.opacity = 1;
        if (t >= total) finish(); else tick = requestAnimationFrame(step);
      };
      const finish = () => {
        if (done) return; done = true; cancelAnimationFrame(tick);
        root.classList.add('hide'); stopSound();
        window.removeEventListener('resize', layout);
        setTimeout(() => { stopDraw(); root.remove(); busy = null; resolve(); }, 480);
      };
      root.addEventListener('click', finish);
      root.addEventListener('touchstart', finish, { passive: true });
      tick = requestAnimationFrame(step);
    });
    return busy;
  }

  window.LekirSplash = { play, active: () => !!busy };
})();
