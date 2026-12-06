/* Lekir Hub · pelayan utama.
   - wss://<ip>:8787/link  untuk phone Lekir (TLS sendiri + token + semakan rangkaian)
   - http://127.0.0.1:8788/api/*  untuk Claude Code (MCP) dan hook, hanya dari PC ini, dengan token tempatan
   - rakan tempatan (muka Lekir desktop dalam Electron) tanpa rangkaian */
'use strict';
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const EventEmitter = require('events');
const { WebSocketServer } = require('ws');
const si = require('systeminformation');
const net = require('./net');
const { forPhone } = require('./deck-default');
const { search } = require('./search');
const { OBS_TEXT } = require('./obs');
const ai = require('./ai');
const skills = require('./skills');

const VERSION = require('../package.json').version;
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const safeEq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

class Hub extends EventEmitter {
  constructor({ config, cert, pc, claude, whisper, email, obs, jobs, focus, confirmOnPc }) {
    super();
    Object.assign(this, { config, cert, pc, claude, whisper, email, obs, jobs, focus, confirmOnPc });
    this.clients = new Map();      // key -> client
    this.seq = 1;
    this.deckState = {};
    this.wakeWindow = null;
    this.lastStats = null; this.lastMediaKey = '';
    this.logs = [];
  }
  get cfg() { return this.config.get(); }

  log(text, level = 'info') {
    const e = { at: Date.now(), text: String(text), level };
    this.logs.push(e); if (this.logs.length > 300) this.logs.shift();
    this.emit('log', e);
  }

  /* ---------------- mula ---------------- */
  async start() {
    const cfg = this.cfg;
    this.https = https.createServer({ key: this.cert.key, cert: this.cert.cert, minVersion: 'TLSv1.2' }, (req, res) => {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Lekir Hub');
    });
    this.wss = new WebSocketServer({ noServer: true, maxPayload: 8 * 1024 * 1024 });
    this.https.on('upgrade', (req, socket, head) => this.onUpgrade(req, socket, head));
    await new Promise((resolve, reject) => { this.https.once('error', reject); this.https.listen(cfg.port, '0.0.0.0', resolve); });
    this.https.on('error', e => this.log('Pelayan: ' + e.message, 'error'));
    this.log(`Hub mendengar di port ${cfg.port} (wss)`);

    /* pemasa dipasang dahulu: jika port API tempatan sudah dipakai, Hub masih berfungsi penuh untuk phone (dulu separuh hidup) */
    this.timers = [
      setInterval(() => this.pushStats(), 5000),
      setInterval(() => this.heartbeat(), 25000),
      setInterval(() => this.recheckNetwork(), 15000)
    ];
    this.api = http.createServer((req, res) => this.onApi(req, res));
    try {
      await new Promise((resolve, reject) => { this.api.once('error', reject); this.api.listen(cfg.apiPort, '127.0.0.1', resolve); });
      this.log(`API tempatan di 127.0.0.1:${cfg.apiPort}`);
    } catch (e) { this.log(`API tempatan tidak dapat dibuka (port ${cfg.apiPort}: ${e.code || e.message}). Claude Code tidak boleh hantar notifikasi ke Lekir; tutup app lain yang guna port itu.`, 'error'); }
    this.pc.on('state', st => this.onPcState(st));
    this.whisper.on('segments', m => this.broadcast({ t: 'transcript', id: m.id, segments: m.segments }));
    this.whisper.on('notice', m => this.broadcast({ t: 'alert', title: 'Mesyuarat', text: m.text, level: 'info' }));
    this.whisper.on('done', m => {
      /* rakaman dari phone: phone yang menghantar menerima pengesahan supaya boleh padam fail audionya */
      const summarise = m.segments > 0 && (m.upload ? this.cfg.whisper.summariseUploads !== false : this.cfg.whisper.autoSummary);
      const owner = m.clientKey && this.clients.get(m.clientKey);
      const saved = { t: 'recSaved', id: m.id, file: m.file, segments: m.list || undefined, minutes: summarise, seconds: m.seconds, complete: m.complete !== false };
      if (owner) owner.send(saved); else this.broadcast(saved);
      this.broadcast({ t: 'transcript', id: m.id, done: true, file: m.file, segments: [] });
      this.broadcast({ t: 'alert', title: 'Mesyuarat', text: m.segments ? `Transkrip "${m.title}" siap dan disimpan di PC.` : `Rakaman "${m.title}" disimpan di PC.` });
      if (summarise) this.summarise(m.file).catch(e => this.log('Ringkasan: ' + e.message, 'error'));
    });
  }
  stop() {
    (this.timers || []).forEach(clearInterval);
    for (const c of this.clients.values()) c.close();
    try { this.wss.close(); this.https.close(); this.api.close(); } catch (e) {}
  }

  /* ---------------- sambungan phone ---------------- */
  async onUpgrade(req, socket, head) {
    const reject = (code, why) => {
      this.log(`Ditolak ${net.clean(req.socket.remoteAddress)}: ${why}`, 'warn');
      try { socket.write(`HTTP/1.1 ${code} ${code === 401 ? 'Unauthorized' : 'Forbidden'}\r\nConnection: close\r\n\r\n`); } catch (e) {}
      socket.destroy();
    };
    let url;
    try { url = new URL(req.url, 'https://hub'); } catch (e) { return reject(400, 'url'); }
    if (url.pathname !== '/link') return reject(403, 'laluan');
    const token = url.searchParams.get('token') || req.headers['x-lekir-token'] || '';
    if (!safeEq(token, this.cfg.token)) return reject(401, 'token salah (phone perlu pair semula)');
    const deviceId = (url.searchParams.get('device') || '').slice(0, 64) || 'tanpa-id';
    if ((this.cfg.blockedDevices || []).includes(deviceId)) return reject(403, 'peranti disekat');
    const ip = req.socket.remoteAddress;
    const ok = await net.allowed(ip, this.cfg);
    if (!ok.ok) return reject(403, ok.why || 'rangkaian tidak dipercayai');
    this.wss.handleUpgrade(req, socket, head, ws => {
      let name = String(req.headers['x-lekir-device'] || ''); try { name = decodeURIComponent(name); } catch (e) {}   // phone mengekod nama (boleh ada huruf bukan ASCII)
      name = name.slice(0, 60);
      this.attach({ key: 'ws-' + this.seq++, deviceId, name, ip: net.clean(ip), via: ok.via, ws });
    });
  }

  attach({ key, deviceId, name, ip, via, ws, localSend }) {
    /* peranti sama sambung semula: tutup yang lama */
    for (const c of this.clients.values()) if (c.deviceId === deviceId && c.key !== key && !localSend) c.close();
    const client = {
      key, deviceId, name: name || 'Phone', ip, via, platform: localSend ? 'desktop' : 'android', look: '', since: Date.now(), lastActive: Date.now(), alive: true,
      send: obj => {
        const s = JSON.stringify(obj);
        if (localSend) { try { localSend(s); } catch (e) {} return; }
        if (ws.readyState === 1) ws.send(s);
      },
      close: () => { if (ws) try { ws.close(1000, 'bye'); } catch (e) {} else this.detach(client); }
    };
    this.clients.set(key, client);
    if (ws) {
      ws.on('message', (data, isBinary) => { if (!isBinary) this.onMessage(client, data.toString()); });
      ws.on('pong', () => { client.alive = true; });
      ws.on('close', () => this.detach(client));
      ws.on('error', () => {});
    }
    this.log(`${client.name} bersambung (${via}${ip ? ' ' + ip : ''})`);
    this.emitClients();
    return client;
  }
  detach(client) {
    if (!this.clients.has(client.key)) return;
    this.clients.delete(client.key);
    this.log(`${client.name} terputus`);
    this.emitClients();
  }
  emitClients() {
    const n = this.clients.size;
    this.broadcast({ t: 'peers', count: n });
    this.emit('clients', this.clientList());
  }
  clientList() { return [...this.clients.values()].map(c => ({ key: c.key, deviceId: c.deviceId, name: c.name, ip: c.ip, via: c.via, platform: c.platform, since: c.since, lastActive: c.lastActive })); }

  /* muka Lekir desktop (Electron) */
  addLocal(sendToRenderer) {
    const client = this.attach({ key: 'local-' + this.seq++, deviceId: 'desktop-' + require('os').hostname(), name: 'Lekir desktop', ip: '', via: 'local', ws: null, localSend: sendToRenderer });
    return { receive: s => this.onMessage(client, s), close: () => this.detach(client) };
  }

  heartbeat() {
    for (const ws of this.wss.clients) {
      if (ws._lekirDead) { ws.terminate(); continue; }
      ws._lekirDead = true;
      ws.once('pong', () => { ws._lekirDead = false; });
      try { ws.ping(); } catch (e) {}
    }
  }

  async recheckNetwork() {
    for (const c of [...this.clients.values()]) {
      if (c.via !== 'wifi') continue;
      const ok = await net.allowed(c.ip, this.cfg);
      if (!ok.ok) { this.log(`${c.name} diputuskan: ${ok.why}`, 'warn'); c.close(); }
    }
  }

  send(client, obj) { client.send(obj); }
  broadcast(obj, exceptKey) { for (const c of this.clients.values()) if (c.key !== exceptKey) c.send(obj); }
  /* phone utama untuk peringatan: android yang paling baru aktif */
  primary() {
    const list = [...this.clients.values()];
    return list.filter(c => c.platform === 'android').sort((a, b) => b.lastActive - a.lastActive)[0] || list[0] || null;
  }

  welcome(client) {
    const cfg = this.cfg, shared = Object.assign({}, cfg.shared);
    if (cfg.shareKeys) {
      const g = this.config.getSecret('geminiKey'), q = this.config.getSecret('groqKey');
      if (g) shared.geminiKey = g; if (q) shared.groqKey = q;
    }
    client.send({
      t: 'welcome', hub: { name: cfg.name, version: VERSION },
      shared, deck: this.phoneDeck(), apps: cfg.apps || null,
      memory: { facts: cfg.memory.facts || [] }, peers: this.clients.size, whisper: this.whisper.ready(),
      skills: cfg.claude && cfg.claude.skills !== false ? skills.forPhone() : []
    });
    if (this.lastStats) client.send(this.lastStats);
  }
  phoneDeck() { return forPhone(this.cfg.deck, this.deckState); }
  pushDeck() { this.broadcast({ t: 'deck', deck: this.phoneDeck() }); }

  /* ---------------- mesej dari phone ---------------- */
  async onMessage(client, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m.t !== 'string') return;
    client.lastActive = Date.now();
    const reply = (ok, extra = {}) => { if (m.reqId) client.send(Object.assign({ t: 'reply', reqId: m.reqId, ok }, extra)); };
    const fail = e => { const msg = (e && e.message) || String(e); this.log(`${client.name} · ${m.t}: ${msg}`, 'warn'); reply(false, { error: msg }); };
    try {
      switch (m.t) {
        case 'hello': {
          const d = m.device || {};
          client.name = String(d.name || client.name).slice(0, 60); client.platform = d.platform || client.platform; client.look = d.look || '';
          const devs = this.cfg.devices; devs[client.deviceId] = Object.assign(devs[client.deviceId] || {}, { name: client.name, platform: client.platform, lastSeen: Date.now(), version: m.version || '' });
          this.config.save(); this.welcome(client); this.emitClients();
          return;
        }
        case 'ping': return reply(true, { text: 'pong' });
        case 'memory': if (m.op === 'set' && Array.isArray(m.facts)) this.syncMemory(client, m.facts); return;
        case 'pc': { const text = await this.pc.run(m.cmd, m.arg, client.name); this.log(`${client.name}: PC ${m.cmd}${m.arg ? ' ' + String(m.arg).slice(0, 40) : ''}`); return reply(true, { text }); }
        case 'deck': { const text = await this.pressDeck(m.id, client); return reply(true, { text }); }
        case 'claude': {
          if ((this.cfg.permissions || {}).claude === 'off') throw new Error('Claude Code dimatikan di Hub');
          this.log(`${client.name}: tanya Claude`);
          const text = await this.claude.ask({ system: m.system, prompt: String(m.prompt || '').slice(0, 20000), image: m.image || null });
          return reply(true, { text });
        }
        case 'search': return reply(true, { results: await search(String(m.q || '').slice(0, 300)) });
        case 'email': return reply(true, { text: await this.email.send(m) });
        case 'dev': {
          this.log(`${client.name}: ubah ${m.repo} · ${String(m.task || '').slice(0, 60)}`);
          this.emit('busy', { what: 'dev', repo: m.repo, on: true });
          try { const r = await this.claude.dev({ repo: m.repo, task: String(m.task || '') }); return reply(true, r); }
          finally { this.emit('busy', { what: 'dev', repo: m.repo, on: false }); }
        }
        case 'devPush': { const text = await this.claude.push({ repo: m.repo, devId: m.devId }); this.log(text); return reply(true, { text }); }
        case 'job': {
          if (m.op === 'add') { const j = this.jobs.add({ when: m.when, prompt: m.prompt }); this.emit('jobs'); return reply(true, { id: j.id, text: `Dijadualkan: ${j.label}` }); }
          if (m.op === 'list') return reply(true, { jobs: this.jobs.list().map(j => ({ id: j.id, label: j.label, prompt: j.prompt, enabled: j.enabled })) });
          if (m.op === 'remove') { this.jobs.remove(m.id); this.emit('jobs'); return reply(true, { text: 'Dibuang' }); }
          throw new Error('op job tidak dikenali');
        }
        case 'wake': return this.claimWake(client, m);
        case 'rec': {
          const id = String(m.id || '').slice(0, 80);
          if (m.op === 'start') this.whisper.start({ id, title: m.title, device: client.name, upload: !!m.upload, startedAt: m.startedAt, clientKey: client.key });
          else if (m.op === 'chunk') {
            const seq = this.whisper.chunk({ id, seq: m.seq, data: m.data });
            const s = this.whisper.sessions.get(id);
            if (s && (s.upload || s.finishing) && seq != null) client.send({ t: 'recAck', id, seq });
          } else if (m.op === 'stop') this.whisper.stop({ id, segments: m.segments }).catch(e => this.log('Rakaman: ' + e.message, 'error'));
          else if (m.op === 'abort') this.whisper.abort({ id });
          this.emit('whisper');
          return;
        }
        case 'focus': if (m.op === 'start') this.focus.start(m.minutes); else this.focus.stop(); this.log(`Mod fokus ${m.op === 'start' ? 'mula ' + (m.minutes || 25) + ' minit' : 'tamat'}`); return;
        default: if (m.reqId) reply(false, { error: 'Hub tidak kenal permintaan ' + m.t });
      }
    } catch (e) { fail(e); }
  }

  /* beberapa phone dengar nama serentak: yang pertama dalam 600 ms menang */
  claimWake(client, m) {
    const now = Date.now();
    if (!this.wakeWindow || now - this.wakeWindow.at > 2500) this.wakeWindow = { at: now, winner: client.key };
    client.send({ t: 'wakeGrant', reqId: m.reqId, ok: this.wakeWindow.winner === client.key });
  }

  /* ingatan dikongsi antara phone; padam di satu phone = padam di semua */
  syncMemory(client, list) {
    const mem = this.cfg.memory; mem.facts = mem.facts || []; mem.tomb = mem.tomb || [];
    const dev = this.cfg.devices[client.deviceId] = this.cfg.devices[client.deviceId] || {};
    const known = new Set(dev.known || []);
    const incoming = new Map(list.filter(f => f && f.text).map(f => [norm(f.text), f]));
    const tomb = new Map(mem.tomb.map(t => [t.t, t.at]));
    /* dipadam oleh peranti ini */
    for (const k of known) if (!incoming.has(k) && mem.facts.some(f => norm(f.text) === k)) { tomb.set(k, Date.now()); mem.facts = mem.facts.filter(f => norm(f.text) !== k); }
    /* ditambah oleh peranti ini */
    for (const [k, f] of incoming) {
      if (mem.facts.some(x => norm(x.text) === k)) continue;
      const deadAt = tomb.get(k);
      if (deadAt && !(f.at > deadAt)) continue;
      tomb.delete(k);
      mem.facts.push({ id: f.id || 'f-' + crypto.randomBytes(4).toString('hex'), text: String(f.text).slice(0, 300), secret: !!f.secret, at: f.at || Date.now() });
    }
    mem.tomb = [...tomb].map(([t, at]) => ({ t, at })).slice(-500);
    const all = new Set(mem.facts.map(f => norm(f.text)));
    for (const c of this.clients.values()) { const d = this.cfg.devices[c.deviceId] = this.cfg.devices[c.deviceId] || {}; d.known = [...all]; }
    this.config.save();
    this.broadcast({ t: 'memory', facts: mem.facts, replace: true });
    this.emit('memory');
  }

  /* ---------------- stream deck ---------------- */
  findButton(id) { for (const p of this.cfg.deck.pages || []) for (const b of p.buttons || []) if (b.id === id) return b; return null; }
  async pressDeck(id, client) {
    const b = this.findButton(id);
    if (!b) throw new Error('Butang tiada di hub');
    this.log(`${client ? client.name : 'Panel'}: deck "${b.label}"`);
    const text = await this.runAction(b.action || {}, client);
    return text || b.label;
  }
  async runAction(a, client) {
    switch (a.type) {
      case 'pc': return this.pc.run(a.cmd, a.arg || '', client ? client.name : 'panel');
      case 'obs': { const r = await this.obs.request(a.req, a.data); const f = OBS_TEXT[a.req]; return f ? f(r, a.data) : 'OBS: ' + a.req; }
      case 'url': return this.pc.run('open_url', a.url);
      case 'app': return this.pc.run('open_app', a.name);
      case 'text': return this.pc.run('type_text', a.text);
      case 'keys': return this.pc.run('keys', a.keys);
      case 'claude': {
        const target = client || this.primary();
        ai.think(String(a.prompt || ''), { claude: this.claude, getSecret: k => this.config.getSecret(k) })
          .then(r => { if (target) target.send({ t: 'say', text: r.text.slice(0, 1500), emotion: 'happy' }); this.log('Deck Claude siap (' + r.via + ')'); })
          .catch(e => { if (target) target.send({ t: 'alert', text: e.message, level: 'error' }); });
        return 'Claude sedang buat…';
      }
      case 'multi': { const out = []; for (const s of a.steps || []) { out.push(await this.runAction(s, client)); await new Promise(r => setTimeout(r, s.delay || 150)); } return out.filter(Boolean).pop() || 'OK'; }
      default: throw new Error('Butang ini belum ada tindakan (ubah di panel Hub › Deck)');
    }
  }

  /* ---------------- status PC ---------------- */
  async pushStats() {
    if (!this.clients.size) return;
    try {
      const [load, mem] = await Promise.all([si.currentLoad(), si.mem()]);
      if (!this.batt || Date.now() - this.batt.at > 60000) { const b = await si.battery(); this.batt = { at: Date.now(), v: b.hasBattery ? Math.round(b.percent) : null, c: !!b.isCharging }; }
      this.lastStats = { t: 'stats', cpu: Math.round(load.currentLoad), ram: Math.round((mem.active / mem.total) * 100), battery: this.batt.v, charging: this.batt.c, vol: this.pc.state.vol, mic: this.pc.state.mic };
      this.broadcast(this.lastStats);
    } catch (e) { /* abaikan */ }
  }
  onPcState(st) {
    const md = st.media || null;
    const key = md ? `${md.title}|${md.artist}|${md.status}` : '';
    if (key !== this.lastMediaKey) { this.lastMediaKey = key; this.broadcast(md ? { t: 'media', title: md.title, artist: md.artist, status: md.status, app: md.app } : { t: 'media', title: '', artist: '', status: 'none' }); }
    const micState = st.mic === 'muted' ? 'red' : '';
    if (this.deckState.mic !== micState) { this.deckState.mic = micState; this.deckState['obs-mic'] = this.deckState['obs-mic'] || ''; this.pushDeck(); }
    this.focus.onState(st, msg => this.broadcast(msg));
  }

  /* ---------------- ringkasan mesyuarat ---------------- */
  async summarise(txtFile) {
    const fs = require('fs');
    const text = fs.readFileSync(txtFile, 'utf8').slice(0, 120000);
    const prompt = `Berikut ialah transkrip mesyuarat (Bahasa Melayu dan English bercampur). Tulis minit mesyuarat dalam Bahasa Melayu, format Markdown:
# Tajuk
## Ringkasan (3-5 ayat)
## Perkara dibincang
## Keputusan
## Tindakan susulan (siapa, apa, bila jika disebut)

Jangan reka maklumat yang tiada dalam transkrip.

TRANSKRIP:
${text}`;
    const r = await ai.think(prompt, { claude: this.claude, getSecret: k => this.config.getSecret(k) });
    const out = txtFile.replace(/\.txt$/i, '') + ' - minit.md';
    fs.writeFileSync(out, r.text, 'utf8');
    this.log(`Minit mesyuarat siap (${r.via})`);
    this.broadcast({ t: 'alert', title: 'Mesyuarat', text: 'Minit mesyuarat siap dan disimpan di PC.' });
    return out;
  }

  /* ---------------- API tempatan (MCP / hook) ---------------- */
  onApi(req, res) {
    const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
    if (!net.isLoopback(req.socket.remoteAddress)) return send(403, { error: 'hanya tempatan' });
    if (req.headers.origin) return send(403, { error: 'pelayar tidak dibenarkan' });   // halang laman web dari menyentuh API
    if (!safeEq(req.headers['x-lekir-token'] || '', this.cfg.localToken)) return send(401, { error: 'token' });
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1e6) req.destroy(); });
    req.on('end', async () => {
      let j = {}; try { j = body ? JSON.parse(body) : {}; } catch (e) { return send(400, { error: 'json' }); }
      const action = (req.url || '').replace(/^\/api\//, '').split('?')[0];
      try { send(200, await this.apiAction(action, j)); }
      catch (e) { send(400, { error: e.message }); }
    });
  }
  async apiAction(action, j) {
    const has = this.clients.size > 0;
    switch (action) {
      case 'status': return {
        hub: this.cfg.name, devices: this.clientList().map(c => ({ name: c.name, via: c.via, platform: c.platform })),
        stats: this.lastStats, media: this.pc.state.media || null, focus: this.focus.active
      };
      case 'say': if (!j.text) throw new Error('text diperlukan'); this.broadcastOrPrimary({ t: 'say', text: String(j.text).slice(0, 1500), emotion: j.emotion || 'happy' }, j.all); return { ok: true, delivered: has };
      case 'alert': this.broadcastOrPrimary({ t: 'alert', title: String(j.title || 'Claude Code').slice(0, 80), text: String(j.text || 'Siap').slice(0, 600), level: j.level || 'info' }, true); this.log(`Alert: ${j.title || ''} ${j.text || ''}`); return { ok: true, delivered: has };
      case 'emotion': this.broadcast({ t: 'emotion', name: String(j.name || 'happy'), ms: +j.ms || 2500 }); return { ok: true };
      case 'remind': {
        const target = this.primary(); if (!target) throw new Error('Tiada phone Lekir bersambung');
        if (!j.text) throw new Error('text diperlukan');
        target.send({ t: 'remind', kind: j.kind || 'reminder', text: String(j.text).slice(0, 200), inMinutes: j.inMinutes != null ? +j.inMinutes : undefined, at: j.at || undefined, repeat: j.repeat || '' });
        return { ok: true, device: target.name };
      }
      case 'chat': { const target = this.primary(); if (!target) throw new Error('Tiada phone Lekir bersambung'); target.send({ t: 'chat', text: String(j.text || '').slice(0, 1000) }); return { ok: true }; }
      case 'command': this.broadcast({ t: 'command', name: String(j.name || ''), look: j.look }); return { ok: true };
      default: throw new Error('tindakan tidak dikenali: ' + action);
    }
  }
  broadcastOrPrimary(obj, all) { if (all) this.broadcast(obj); else { const p = this.primary(); if (p) p.send(obj); } }
}

module.exports = { Hub, VERSION, norm };
