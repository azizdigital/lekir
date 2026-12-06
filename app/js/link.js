/* Lekir · sambungan ke Hub PC.
   APK: soket native dengan TLS yang dipin (cap jari dari QR).
   Desktop (Electron): terus dalam proses yang sama.
   PWA: tiada (Chrome sekat sambungan ke alamat dalam rumah). */
(function () {
  'use strict';
  const L = window.L;
  const waiters = {}, subs = {};
  let retryTimer = 0, retryN = 0, pinWarned = false;

  const K = L.link = {
    supported: !!((L.native && L.native.linkConnect) || L.electron),
    connected: false,
    hubName: '',
    stats: null, media: null, deck: null, apps: null, skills: [], hubWhisper: undefined, peers: 0,
    on(t, fn) { (subs[t] = subs[t] || []).push(fn); },
    send(obj) {
      if (!K.connected) return false;
      const s = JSON.stringify(obj);
      try {
        if (L.electron) L.electron.linkSend(s);
        else L.native.linkSend(s);
        return true;
      } catch (e) { return false; }
    },
    request(t, payload = {}, timeout = 120000) {
      return new Promise((resolve, reject) => {
        if (!K.connected) return reject(new Error('hub-offline'));
        const reqId = L.rid();
        waiters[reqId] = { resolve, reject };
        setTimeout(() => { if (waiters[reqId]) { delete waiters[reqId]; reject(new Error('timeout')); } }, timeout);
        K.send(Object.assign({ t, reqId }, payload));
      });
    },
    connect() {
      clearTimeout(retryTimer);
      if (L.electron) { L.electron.linkOpen(); return; }
      const h = L.S.hub;
      if (!L.native || !h.token || !h.urls || !h.urls.length) return;
      try { L.native.linkConnect(JSON.stringify(h.urls), h.fingerprint, h.token, L.S.deviceId, L.S.deviceName); } catch (e) {}
    },
    close() {
      clearTimeout(retryTimer); if (L.native && L.native.linkClose) try { L.native.linkClose(); } catch (e) {}
      Object.keys(waiters).forEach(id => { waiters[id].reject(new Error('hub-offline')); delete waiters[id]; });   // permintaan menunggu tidak tergantung
      K.connected = false; L.emit('link', false);
    },
    /* payload QR dari hub: lekir://pair?d=<base64 JSON> atau JSON terus */
    parsePair(text) {
      try {
        let raw = text.trim();
        const m = raw.match(/[?&#]d=([^&]+)/); if (m) raw = decodeURIComponent(escape(atob(decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/'))));
        const o = JSON.parse(raw);
        if (!o || !o.u || !o.f || !o.k) return null;
        return o;
      } catch (e) { return null; }
    },
    pair(o) {
      L.S.hub = { urls: o.u, fingerprint: o.f, token: o.k, name: o.n || 'PC' }; L.save();
      retryN = 0; pinWarned = false; K.connect();
    },
    unpair() { K.close(); L.S.hub = { urls: [], fingerprint: '', token: '', name: '' }; L.save(); },
    /* bila banyak phone dengar nama serentak, hub pilih satu */
    claimWake() {
      if (!K.connected || K.peers < 2) return Promise.resolve(true);
      return K.request('wake', { ts: Date.now() }, 450).then(r => !!r.ok).catch(() => true);
    }
  };

  function handle(msg) {
    if (msg.reqId && waiters[msg.reqId] && (msg.t === 'reply' || msg.t === 'wakeGrant')) {
      const w = waiters[msg.reqId]; delete waiters[msg.reqId];
      msg.ok === false && msg.t === 'reply' ? w.reject(Object.assign(new Error(msg.error || 'error'), { friendly: msg.error })) : w.resolve(msg);
      return;
    }
    switch (msg.t) {
      case 'welcome':
        K.hubName = msg.hub && msg.hub.name || L.S.hub.name;
        K.deck = msg.deck || null; K.apps = msg.apps || null; K.skills = Array.isArray(msg.skills) ? msg.skills : []; K.hubWhisper = msg.whisper; K.peers = msg.peers || 1;
        if (msg.shared) {
          let changed = false;
          ['geminiKey', 'groqKey', 'userName', 'liveVoice'].forEach(k => { if (msg.shared[k] && !L.S[k]) { L.S[k] = msg.shared[k]; changed = true; } });
          if (changed) L.save();
        }
        if (msg.memory && Array.isArray(msg.memory.facts)) mergeFacts(msg.memory.facts);
        L.emit('deck', K.deck); L.emit('apps', K.apps);
        break;
      case 'stats': K.stats = msg; break;
      case 'media': K.media = msg; break;
      case 'deck': K.deck = msg.deck; break;
      case 'peers': K.peers = msg.count || 1; break;
      case 'memory': if (Array.isArray(msg.facts)) { if (msg.replace) L.tasks.setFacts(msg.facts); else mergeFacts(msg.facts); } break;
    }
    (subs[msg.t] || []).forEach(fn => { try { fn(msg); } catch (e) { console.error(e); } });
    L.emit('hub:' + msg.t, msg);
  }
  function mergeFacts(remote) {
    const local = L.tasks.facts(), byText = new Map(local.map(f => [L.normalize(f.text), f]));
    remote.forEach(f => { if (!byText.has(L.normalize(f.text))) byText.set(L.normalize(f.text), f); });
    L.tasks.setFacts([...byText.values()]);
  }

  window.LekirNative.onLink = (type, data) => {
    if (type === 'open') {
      K.connected = true; retryN = 0; L.emit('link', true); L.diag && L.diag.mark('hub', 'bersambung');
      K.send({ t: 'hello', device: { id: L.S.deviceId, name: L.S.deviceName, look: L.S.look, platform: L.platform }, version: L.version });
      K.send({ t: 'memory', op: 'set', facts: L.tasks.facts() });
    } else if (type === 'message') {
      let msg; try { msg = JSON.parse(data); } catch (e) { return; } handle(msg);
    } else if (type === 'close' || type === 'error') {
      const was = K.connected; K.connected = false; if (was) { L.emit('link', false); L.diag && L.diag.mark('hub', 'terputus ' + (data || type)); }
      Object.keys(waiters).forEach(id => { waiters[id].reject(new Error('hub-offline')); delete waiters[id]; });
      clearTimeout(retryTimer);
      /* sijil tak sepadan: cuba semula tak akan berjaya; beritahu sekali dan berhenti sehingga pair semula */
      if (type === 'error' && data === 'pin') { if (!pinWarned) { pinWarned = true; L.emit('toast', 'Sijil PC tak sepadan. Pair semula dengan QR.'); } retryTimer = setTimeout(K.connect, 5 * 60000); return; }
      retryTimer = setTimeout(K.connect, Math.min(30000, 2000 * (++retryN)));
    }
  };
  if (L.electron) L.electron.onLink((type, data) => window.LekirNative.onLink(type, data));
})();
