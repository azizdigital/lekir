/* Lekir Hub · kawalan PC Windows melalui ejen PowerShell yang sentiasa hidup (cepat, tiada kompil berulang). */
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const EventEmitter = require('events');
const paths = require('./paths');

const PS_DIR = path.join(__dirname, 'ps');
const isWin = process.platform === 'win32';

/* arahan -> kategori kebenaran */
const CATEGORY = {
  volume_up: 'volume', volume_down: 'volume', volume_set: 'volume', volume_get: 'volume', mute: 'volume',
  mic_mute: 'mic', mic_unmute: 'mic', mic_toggle: 'mic', mic_state: 'mic',
  play_pause: 'media', next: 'media', prev: 'media', stop_media: 'media',
  lock: 'lock', screenshot: 'screenshot',
  open_app: 'open_app', list_apps: 'open_app', open_url: 'open_url', open_folder: 'open_url',
  type_text: 'type_text', keys: 'keys',
  shutdown: 'shutdown', restart: 'restart', cancel_shutdown: 'lock'
};
const LABEL = {
  shutdown: 'tutup PC', restart: 'restart PC', type_text: 'menaip di PC', keys: 'tekan kekunci di PC', open_app: 'buka app',
  open_url: 'buka laman', lock: 'kunci PC', screenshot: 'tangkap skrin', mic: 'mic', volume: 'volume', media: 'muzik'
};

class PowerShellProc extends EventEmitter {
  constructor(script, name) {
    super(); this.script = script; this.name = name; this.proc = null; this.buf = ''; this.dead = false; this.restarts = 0;
  }
  start() {
    if (!isWin || this.dead) return;
    const p = spawn('powershell.exe', ['-NoProfile', '-NoLogo', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(PS_DIR, this.script)], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc = p; this.buf = ''; this.startedAt = Date.now();
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', d => {
      this.buf += d; let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const line = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        if (!line) continue;
        let o = null; try { o = JSON.parse(line); } catch (e) { /* bukan JSON */ }
        if (o) { if (o.text === 'ready' || o.t === 'ready') this.restarts = 0; this.emit('line', o); }   // berjalan elok: kiraan mula semula ditetapkan semula
      }
    });
    p.stderr.setEncoding('utf8');
    p.stderr.on('data', d => this.emit('log', `[${this.name}] ${String(d).trim()}`));
    p.on('error', e => this.emit('log', `[${this.name}] gagal mula: ${e.message}`));   // tanpa ini Hub boleh ranap
    p.on('exit', code => {
      this.proc = null; this.emit('exit', code);
      if (Date.now() - this.startedAt > 300000) this.restarts = 0;   // sudah berjalan lama: ini bukan gelung ranap
      if (!this.dead && this.restarts++ < 20) setTimeout(() => this.start(), 2000 * Math.min(this.restarts, 10));
    });
    p.stdin.on('error', () => {});
  }
  write(obj) { if (this.proc) this.proc.stdin.write(JSON.stringify(obj) + '\n'); }
  stop() { this.dead = true; if (this.proc) try { this.proc.kill(); } catch (e) {} }
}

class PC extends EventEmitter {
  constructor(getCfg, confirmOnPc) {
    super();
    this.getCfg = getCfg; this.confirmOnPc = confirmOnPc || (async () => false);
    this.seq = 1; this.waiting = new Map(); this.ready = false;
    this.state = { fg: null, idle: 0, mic: '', vol: null, media: null };
    this.agent = new PowerShellProc('agent.ps1', 'agent');
    this.monitor = new PowerShellProc('monitor.ps1', 'monitor');
    this.agent.on('line', m => {
      if (m.id === 0 && m.text === 'ready') { this.ready = true; return; }
      const w = this.waiting.get(m.id); if (!w) return;
      this.waiting.delete(m.id); clearTimeout(w.timer);
      m.ok ? w.resolve(m.text) : w.reject(new Error(m.text || 'gagal'));
    });
    this.agent.on('exit', () => { this.ready = false; for (const [, w] of this.waiting) w.reject(new Error('ejen PC berhenti')); this.waiting.clear(); });
    this.monitor.on('line', m => { Object.assign(this.state, m); this.emit('state', this.state); });
    for (const p of [this.agent, this.monitor]) p.on('log', l => this.emit('log', l));
  }
  start() { this.agent.start(); this.monitor.start(); }
  stop() { this.agent.stop(); this.monitor.stop(); }
  get supported() { return isWin; }

  raw(cmd, arg = '', timeout = 20000) {
    if (!isWin) return Promise.reject(new Error('Kawalan PC hanya untuk Windows'));
    if (!this.agent.proc) return Promise.reject(new Error('Ejen PC belum sedia'));
    return new Promise((resolve, reject) => {
      const id = this.seq++;
      const timer = setTimeout(() => { this.waiting.delete(id); reject(new Error('PC tidak menjawab')); }, timeout);
      this.waiting.set(id, { resolve, reject, timer });
      this.agent.write({ id, cmd, arg: String(arg == null ? '' : arg) });
    });
  }

  /* dengan semakan kebenaran */
  async run(cmd, arg = '', who = 'phone') {
    const c = String(cmd || '').trim();
    const cat = CATEGORY[c];
    if (!cat) throw new Error(`Arahan PC tidak dikenali: ${c}`);
    await this.check(cat, `${LABEL[cat] || cat}${arg ? ': ' + String(arg).slice(0, 80) : ''}`, who);
    let a = arg;
    if (c === 'open_url') {
      if (!/^https?:\/\//i.test(String(a))) a = 'https://' + String(a).replace(/^\/+/, '');
      try { const u = new URL(a); if (!/^https?:$/.test(u.protocol)) throw 0; a = u.toString(); } catch (e) { throw new Error('Alamat web tidak sah'); }
    }
    if (c === 'open_folder') a = a === 'lekir' || !a ? paths.ensure(paths.docs()) : paths.ensure(paths.docs(String(a).replace(/[\\/:*?"<>|.]+/g, '_')));
    if (c === 'type_text' && String(a).length > 4000) throw new Error('Teks terlalu panjang');
    return this.raw(c, a, c === 'screenshot' || c === 'open_app' ? 30000 : 15000);
  }

  async check(cat, what, who) {
    const perm = (this.getCfg().permissions || {})[cat] || 'off';
    if (perm === 'off') throw new Error(`Kebenaran "${LABEL[cat] || cat}" dimatikan di Hub PC`);
    if (perm === 'pc') {
      const ok = await this.confirmOnPc(`Lekir (${who}) minta ${what}. Benarkan?`);
      if (!ok) throw new Error('Tidak dibenarkan di PC');
    }
  }
}

module.exports = { PC, CATEGORY };
