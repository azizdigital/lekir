/* Lekir · bunyi: chirp, deringan alarm, azan (fail awak sendiri), main audio URL. */
(function () {
  'use strict';
  const L = window.L;
  let AC = null, ringTimer = 0, player = null, playerEnd = null;

  const S = L.sound = {
    ctx() { return AC; },
    unlock() {
      try { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) {}
      return AC;
    },
    tone(f1, f2, start, dur, type = 'sine', vol = 0.18) {
      if (!AC) return;
      const now = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.setValueAtTime(f1, now + start); o.frequency.exponentialRampToValueAtTime(f2, now + start + dur);
      g.gain.setValueAtTime(0.0001, now + start); g.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      o.connect(g).connect(AC.destination); o.start(now + start); o.stop(now + start + dur + 0.05);
    },
    chirp(kind) {
      const t = S.tone.bind(S);
      if (kind === 'tap') t(700, 1300, 0, 0.12);
      else if (kind === 'wake') { t(880, 880, 0, 0.09); t(1320, 1320, 0.1, 0.12); }
      else if (kind === 'giggle') { for (let i = 0; i < 4; i++) t(900 + i * 120, 1400 + i * 120, i * 0.08, 0.07, 'triangle', 0.14); }
      else if (kind === 'annoyed') t(260, 160, 0, 0.35, 'square', 0.08);
      else if (kind === 'love') { t(660, 990, 0, 0.15); t(990, 1320, 0.16, 0.2); }
      else if (kind === 'surprise') t(500, 1600, 0, 0.18, 'triangle', 0.15);
      else if (kind === 'sleep') t(600, 250, 0, 0.6, 'sine', 0.1);
      else if (kind === 'error') { t(400, 300, 0, 0.15, 'square', 0.07); t(300, 200, 0.17, 0.2, 'square', 0.07); }
      else if (kind === 'shutter') { t(2000, 800, 0, 0.05, 'square', 0.06); t(1500, 600, 0.06, 0.05, 'square', 0.05); }
      else if (kind === 'done') { t(660, 660, 0, 0.12); t(880, 880, 0.13, 0.12); t(1320, 1320, 0.26, 0.25); }
      else if (kind === 'chime') { [523, 659, 784, 1047].forEach((f, i) => t(f, f, i * 0.35, 1.2, 'sine', 0.16)); }
    },
    ringStart(kind = 'alarm') {
      S.ringStop();
      const once = () => kind === 'alarm'
        ? (S.tone(880, 880, 0, 0.18, 'square', 0.12), S.tone(880, 880, 0.25, 0.18, 'square', 0.12), S.tone(1175, 1175, 0.5, 0.3, 'square', 0.12))
        : S.chirp('chime');
      once(); ringTimer = setInterval(once, kind === 'alarm' ? 1200 : 2600);
      if (L.native && L.native.vibrate) try { L.native.vibrate(600); } catch (e) {}
    },
    ringStop() { clearInterval(ringTimer); ringTimer = 0; },
    async playUrl(url, onEnd) {
      S.stopAudio();
      /* onEnd mesti dipanggil SEKALI walaupun audio dihentikan dengan tangan (contoh azan dihentikan):
         jika tidak, Lekir kekal "dijeda" dan wake word mati sehingga app dibuka semula */
      let fired = false; const fire = (e) => { if (fired) return; fired = true; if (playerEnd === fire) playerEnd = null; onEnd && onEnd(e); };
      playerEnd = fire;
      player = new Audio(url); player.preload = 'auto';
      player.onended = () => { player = null; fire(); };
      player.onerror = () => { player = null; fire(new Error('audio')); };
      try { await player.play(); return true; } catch (e) { player = null; fire(e); return false; }
    },
    playing() { return !!player; },
    stopAudio() { if (player) { try { player.pause(); } catch (e) {} player = null; } const f = playerEnd; playerEnd = null; if (f) f(); },
    stopAll() { S.ringStop(); S.stopAudio(); }
  };

  /* ---- fail azan awak sendiri, disimpan dalam IndexedDB ---- */
  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('lekir', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  S.saveFile = async (key, blob) => {
    const d = await db();
    return new Promise((res, rej) => { const tx = d.transaction('files', 'readwrite'); tx.objectStore('files').put(blob, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  };
  S.getFile = async (key) => {
    try {
      const d = await db();
      return await new Promise((res) => { const r = d.transaction('files').objectStore('files').get(key); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); });
    } catch (e) { return null; }
  };
  S.azan = async (isSubuh, onEnd) => {
    const blob = (isSubuh && await S.getFile('azanSubuh')) || await S.getFile('azan');
    if (blob) { const url = URL.createObjectURL(blob); return S.playUrl(url, (e) => { URL.revokeObjectURL(url); onEnd && onEnd(e); }); }
    S.chirp('chime'); setTimeout(() => onEnd && onEnd(), 1800); return true;
  };
})();
