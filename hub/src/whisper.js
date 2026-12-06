/* Lekir Hub · transkrip mesyuarat OFFLINE dengan whisper.cpp di PC.
   Phone hantar audio 16 kHz mono (PCM16) setiap 5 saat. Hub potong setiap 30 saat dan transkrip.
   Hasil: Documents\Lekir\Mesyuarat\<tarikh> <tajuk>.txt / .srt / .wav */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const EventEmitter = require('events');
const util = require('./util');
const paths = require('./paths');

const RATE = 16000, SEG_SEC = 30;
const MODELS = {
  tiny: '75 MB · laju, kurang tepat',
  base: '142 MB · laju',
  small: '466 MB · seimbang (disyorkan)',
  medium: '1.5 GB · tepat, perlahan',
  'large-v3-turbo-q5_0': '574 MB · paling tepat untuk PC laju',
  'large-v3-turbo': '1.6 GB · paling tepat, perlukan PC kuat'
};

function wavHeader(dataBytes) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + dataBytes, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(dataBytes, 40);
  return h;
}

class Whisper extends EventEmitter {
  constructor(getCfg, log) {
    super(); this.getCfg = getCfg; this.log = log || (() => {});
    this.dir = paths.ensure(paths.file('whisper'));
    this.sessions = new Map(); this.queue = Promise.resolve(); this.installing = null;
  }
  get models() { return MODELS; }
  modelPath(m) { return path.join(this.dir, `ggml-${m || this.getCfg().whisper.model}.bin`); }
  findBin() {
    const walk = (d, depth) => {
      if (depth > 4 || !fs.existsSync(d)) return null;
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, f.name);
        if (f.isFile() && /^(whisper-cli|main)(\.exe)?$/i.test(f.name)) return p;
      }
      for (const f of fs.readdirSync(d, { withFileTypes: true })) if (f.isDirectory()) { const r = walk(path.join(d, f.name), depth + 1); if (r) return r; }
      return null;
    };
    const custom = this.getCfg().whisper.binPath;
    if (custom && fs.existsSync(custom)) return custom;
    return walk(path.join(this.dir, 'bin'), 0);
  }
  status() {
    const m = this.getCfg().whisper.model;
    return { bin: !!this.findBin(), model: m, modelReady: fs.existsSync(this.modelPath(m)), installing: !!this.installing, models: MODELS, active: [...this.sessions.values()].map(s => ({ id: s.id, title: s.title, sec: Math.round(s.total / RATE) })) };
  }

  /* muat turun whisper.cpp (Windows x64) + model */
  install(progress = () => {}) {
    if (this.installing) return this.installing;
    this.installing = (async () => {
      const cfg = this.getCfg();
      if (!this.findBin()) {
        if (process.platform !== 'win32' && !cfg.whisper.binUrl) throw new Error('Muat turun automatik hanya untuk Windows. Letak laluan whisper-cli dalam tetapan.');
        /* whisper.cpp v1.9.x tidak lagi terbitkan fail Windows: guna binaan Lekir sendiri (release "whisper-win"),
           sandaran: cari release whisper.cpp lama yang masih ada whisper-bin-x64.zip */
        let url = cfg.whisper.binUrl;
        if (!url) {
          progress('Mencari whisper.cpp untuk Windows…');
          const H = { headers: { 'user-agent': 'LekirHub/1.0', accept: 'application/vnd.github+json' } };
          const pick = assets => (assets || []).find(x => /^whisper-bin-x64\.zip$/i.test(x.name)) || (assets || []).find(x => /bin-x64\.zip$/i.test(x.name) && !/cublas|cuda|blas|vulkan/i.test(x.name));
          try {
            const r = await fetch('https://api.github.com/repos/azizdigital/lekir/releases/tags/whisper-win', H);
            if (r.ok) { const a = pick((await r.json()).assets); if (a) url = a.browser_download_url; }
          } catch (e) {}
          if (!url) {
            const r = await fetch('https://api.github.com/repos/ggml-org/whisper.cpp/releases?per_page=15', H);
            if (!r.ok) throw new Error('Tak dapat semak GitHub (' + r.status + ')');
            for (const rel of await r.json()) { const a = pick(rel.assets); if (a) { url = a.browser_download_url; break; } }
          }
          if (!url) throw new Error('Fail Windows whisper.cpp tidak dijumpai. Muat turun whisper-bin-x64.zip dari github.com/azizdigital/lekir/releases/tag/whisper-win dan letak laluan whisper-cli.exe dalam tetapan.');
        }
        const zip = path.join(this.dir, 'whisper-bin.zip');
        await util.download(url, zip, p => progress(`Muat turun whisper.cpp ${p >= 0 ? p + '%' : ''}`));
        progress('Membuka zip…');
        const out = path.join(this.dir, 'bin');
        fs.rmSync(out, { recursive: true, force: true });
        const r = await util.run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath '${zip.replace(/'/g, "''")}' -DestinationPath '${out.replace(/'/g, "''")}' -Force`], { timeout: 180000 });
        if (r.code !== 0) throw new Error('Gagal buka zip: ' + r.stderr.slice(0, 200));
        fs.unlink(zip, () => {});
        if (!this.findBin()) throw new Error('whisper-cli.exe tidak dijumpai selepas buka zip');
      }
      const m = cfg.whisper.model;
      if (!fs.existsSync(this.modelPath(m))) {
        await util.download(`https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${m}.bin`, this.modelPath(m), p => progress(`Muat turun model ${m} ${p >= 0 ? p + '%' : ''}`));
      }
      progress('Whisper sedia ✓');
      return true;
    })().finally(() => { this.installing = null; });
    return this.installing;
  }

  ready() { return !!this.findBin() && fs.existsSync(this.modelPath()); }

  async transcribeWav(file, offsetSec = 0) {
    const bin = this.findBin();
    if (!bin || !fs.existsSync(this.modelPath())) throw new Error('Whisper belum dipasang');
    const w = this.getCfg().whisper;
    const threads = w.threads || Math.max(2, Math.min(8, os.cpus().length - 1));
    const args = ['-m', this.modelPath(), '-f', file, '-l', w.lang || 'auto', '-t', String(threads), '-np'];
    if (w.prompt) args.push('--prompt', w.prompt);
    const r = await util.run(bin, args, { timeout: 30 * 60000, cwd: path.dirname(bin) });
    if (r.code !== 0 && !r.stdout) throw new Error('Whisper gagal: ' + r.stderr.slice(-200));
    const segs = [];
    const re = /^\[(\d+):(\d+):(\d+)[.,](\d+)\s*-->\s*(\d+):(\d+):(\d+)[.,](\d+)\]\s*(.*)$/;
    for (const line of r.stdout.split(/\r?\n/)) {
      const m = line.trim().match(re); if (!m) continue;
      const text = m[9].trim();
      if (!text || /^\[(BLANK_AUDIO|MUSIC|Music|muzik)\]$/i.test(text) || /^\(.*\)$/.test(text)) continue;
      const s = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
      const e = (+m[5]) * 3600 + (+m[6]) * 60 + (+m[7]) + (+m[8]) / 1000;
      segs.push({ start: s + offsetSec, end: e + offsetSec, time: util.hms(s + offsetSec), text });
    }
    return segs;
  }

  /* ---------- sesi rakaman dari phone ---------- */
  /* upload = rakaman penuh dari phone (selepas mesyuarat, mungkin sudah ada transkrip dari phone) */
  start({ id, title, device, upload, startedAt, clientKey }) {
    if (this.sessions.has(id)) {
      const old = this.sessions.get(id);
      /* rakaman yang sama sedang disiapkan (transkrip penuh boleh ambil masa lama): jangan buang atau tindih.
         Phone yang menghantar semula diakui sahaja; recSaved dihantar bila kerja lama siap. */
      if (old.finishing) { old.clientKey = clientKey || old.clientKey; old.ghost = true; return old; }
      if (!upload) return old;
      this.abort({ id });
    }
    const when = startedAt ? new Date(+startedAt) : new Date();
    const name = `${util.stamp(isNaN(when) ? new Date() : when)} ${util.safeName(title || 'Mesyuarat')}`;
    const dir = paths.ensure(paths.docs('Mesyuarat'));
    const tmp = paths.ensure(paths.file('rakaman'));
    const s = { id, title: title || 'Mesyuarat', device, name, dir, pcmFile: path.join(tmp, String(id).replace(/[^\w.-]/g, '_') + '.pcm'), pending: [], pendingLen: 0, total: 0, segStart: 0, segments: [], lastSeq: -1, stopped: false, upload: !!upload, clientKey };
    fs.writeFileSync(s.pcmFile, Buffer.alloc(0));
    this.sessions.set(id, s);
    this.log(`${upload ? 'Terima rakaman' : 'Rakam mula'}: ${s.title} (${device || 'phone'})`);
    if (!upload && !this.ready()) this.emit('notice', { id, text: 'Whisper belum dipasang di PC. Audio tetap disimpan; transkrip boleh dibuat kemudian dari panel Hub.' });
    return s;
  }
  /* pulangkan seq yang diterima (untuk pengakuan muat naik), atau null */
  chunk({ id, seq, data }) {
    const s = this.sessions.get(id); if (!s) return null;
    if (s.finishing) return typeof seq === 'number' ? seq : null;   // sedang disiapkan: akui, abaikan data
    if (s.stopped) return null;
    if (typeof seq === 'number' && seq <= s.lastSeq) return seq; // ulangan: akui sahaja
    if (s.upload && typeof seq === 'number' && seq !== s.lastSeq + 1) return null; // tertinggal: phone akan hantar semula
    if (!s.upload && typeof seq === 'number' && seq !== s.lastSeq + 1) { s.gap = true; this.log(`Rakaman ${s.title}: ${seq - s.lastSeq - 1} potongan audio tidak sampai; phone akan hantar rakaman penuh`); }
    s.lastSeq = typeof seq === 'number' ? seq : s.lastSeq + 1;
    const b = Buffer.from(data || '', 'base64');
    if (!b.length) return s.lastSeq;
    fs.appendFileSync(s.pcmFile, b);
    s.total += b.length / 2;
    if (!s.upload) { s.pending.push(b); s.pendingLen += b.length; if (s.pendingLen >= SEG_SEC * RATE * 2) this.cut(s); }
    return s.lastSeq;
  }
  abort({ id }) {
    const s = this.sessions.get(id); if (!s) return false;
    if (s.finishing) return false;   // jangan buang rakaman yang sedang disimpan
    s.stopped = true; this.sessions.delete(id);
    fs.unlink(s.pcmFile, () => {});
    this.log(`Rakaman separuh dibuang: ${s.title}`);
    return true;
  }
  /* potong di tempat paling senyap dalam 4 saat terakhir, supaya ayat tak terputus di tengah */
  quietSplit(pcm) {
    const win = RATE / 10 * 2, from = Math.max(0, pcm.length - RATE * 2 * 4);
    let best = pcm.length, bestE = Infinity;
    for (let i = from; i + win <= pcm.length; i += win) {
      let e = 0; for (let j = i; j < i + win; j += 8) { const v = pcm.readInt16LE(j); e += v * v; }
      if (e < bestE) { bestE = e; best = i + win / 2; }
    }
    return best - (best % 2);
  }
  cut(s, final) {
    if (!s.pendingLen) return;
    let pcm = Buffer.concat(s.pending); s.pending = []; s.pendingLen = 0;
    if (!final) {
      const at = this.quietSplit(pcm);
      const rest = pcm.subarray(at);
      if (rest.length) { s.pending = [Buffer.from(rest)]; s.pendingLen = rest.length; }
      pcm = pcm.subarray(0, at);
    }
    const offset = s.segStart; s.segStart += pcm.length / 2 / RATE;
    if (pcm.length < RATE) return; // < 0.5 s
    if (!this.ready()) return;
    const wav = path.join(paths.file('rakaman'), `${String(s.id).replace(/[^\w.-]/g, '_')}-${Math.round(offset)}.wav`);   // sama seperti pcmFile
    fs.writeFileSync(wav, Buffer.concat([wavHeader(pcm.length), pcm]));
    /* satu kegagalan tidak boleh "meracun" barisan: this.queue sentiasa janji yang berjaya */
    this.queue = this.queue.catch(() => {}).then(async () => {
      try {
        const segs = await this.transcribeWav(wav, offset);
        s.segments.push(...segs);
        if (segs.length) this.emit('segments', { id: s.id, segments: segs.map(x => ({ start: x.start, end: x.end, time: x.time, text: x.text })) });
      } catch (e) { this.log('Whisper: ' + e.message); }
      finally { fs.unlink(wav, () => {}); }
    });
  }
  async stop({ id, segments }) {
    const s = this.sessions.get(id); if (!s || s.stopped) return null;
    s.stopped = true; s.finishing = true;
    if (s.upload) {
      if (Array.isArray(segments) && segments.length) {
        s.segments = segments.filter(x => x && x.text).map(x => ({ start: +x.start || 0, end: +x.end || +x.start || 0, time: x.time || util.hms(+x.start || 0), text: String(x.text).slice(0, 2000) }));
        s.fromPhone = true;
      } else s.transcribeAll = this.ready();
    } else this.cut(s, true);
    await this.queue.catch(() => {});
    try { return await this.finish(s); }
    finally { if (this.sessions.get(id) === s) this.sessions.delete(id); }
  }
  /* nama fail unik; mesyuarat yang sama (id sama, dihantar semula) guna nama asalnya */
  fileBase(s) {
    const idx = path.join(s.dir, '.lekir-ids.json');
    let ids = {}; try { ids = JSON.parse(fs.readFileSync(idx, 'utf8')) || {}; } catch (e) {}
    let name = ids[s.id];
    if (!name) {
      name = s.name;
      for (let n = 2; fs.existsSync(path.join(s.dir, name + '.wav')) || fs.existsSync(path.join(s.dir, name + '.txt')); n++) name = `${s.name} (${n})`;
      ids[s.id] = name;
      const keys = Object.keys(ids); if (keys.length > 500) keys.slice(0, keys.length - 500).forEach(k => delete ids[k]);
      try { fs.writeFileSync(idx, JSON.stringify(ids)); } catch (e) {}
    }
    return path.join(s.dir, name);
  }
  async finish(s) {
    const base = this.fileBase(s);
    const pcm = fs.readFileSync(s.pcmFile);
    fs.writeFileSync(base + '.wav', Buffer.concat([wavHeader(pcm.length), pcm]));
    fs.unlink(s.pcmFile, () => {});
    if (s.transcribeAll) {
      const job = this.queue.catch(() => {}).then(() => this.transcribeWav(base + '.wav', 0));
      this.queue = job.catch(() => {});
      try { s.segments = await job; s.hubTranscribed = true; }
      catch (e) { this.log('Whisper: ' + e.message); }
    }
    if (s.segments.length) this.writeText(base, s.title, s.segments);
    this.log(`Rakam tamat: ${s.title} · ${util.hms(pcm.length / 2 / RATE)} · ${s.segments.length} segmen${s.fromPhone ? ' (transkrip dari phone)' : ''}`);
    const out = {
      id: s.id, title: s.title, file: s.segments.length ? base + '.txt' : base + '.wav', wav: base + '.wav', segments: s.segments.length, seconds: pcm.length / 2 / RATE,
      upload: s.upload, clientKey: s.clientKey, complete: !s.gap, list: s.hubTranscribed ? s.segments.map(x => ({ start: x.start, end: x.end, time: x.time, text: x.text })) : null
    };
    this.emit('done', out);
    return out;
  }
  writeText(base, title, segs) {
    const txt = `${title}\n${util.stamp()}\n\n` + segs.map(x => `[${x.time}] ${x.text}`).join('\n') + '\n';
    fs.writeFileSync(base + '.txt', txt, 'utf8');
    const t = s => { const ms = Math.round(s * 1000); return util.hms(Math.floor(ms / 1000)) + ',' + String(ms % 1000).padStart(3, '0'); };   // tiada ',1000'
    fs.writeFileSync(base + '.srt', segs.map((x, i) => `${i + 1}\n${t(x.start)} --> ${t(x.end)}\n${x.text}\n`).join('\n'), 'utf8');
  }

  /* transkrip semula rakaman lama (.wav dalam folder Mesyuarat) */
  async transcribeFile(wavFile, progress = () => {}) {
    progress('Mentranskrip… (boleh ambil masa)');
    const segs = await this.transcribeWav(wavFile, 0);
    const base = wavFile.replace(/\.wav$/i, '');
    this.writeText(base, path.basename(base), segs);
    progress(`Siap: ${segs.length} segmen`);
    return base + '.txt';
  }

  list() {
    const dir = paths.docs('Mesyuarat');
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir);
    const names = [...new Set(files.filter(f => /\.(wav|txt)$/i.test(f)).map(f => f.replace(/\.(wav|txt|srt|md)$/i, '')))];
    return names.sort().reverse().slice(0, 50).map(n => ({
      name: n, dir,
      txt: files.includes(n + '.txt') ? path.join(dir, n + '.txt') : null,
      wav: files.includes(n + '.wav') ? path.join(dir, n + '.wav') : null,
      md: files.includes(n + ' - minit.md') ? path.join(dir, n + ' - minit.md') : null
    }));
  }
}

module.exports = { Whisper, MODELS, wavHeader };
