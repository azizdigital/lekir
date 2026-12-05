/* Lekir Hub · alatan kecil */
'use strict';
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const path = require('path');

const isWin = process.platform === 'win32';

/* cari program dalam PATH (Windows: utamakan .exe, kemudian .cmd) */
const whichCache = {};
function which(name) {
  if (whichCache[name] !== undefined) return Promise.resolve(whichCache[name]);
  return new Promise(resolve => {
    execFile(isWin ? 'where' : 'which', [name], { windowsHide: true, timeout: 5000 }, (err, out) => {
      if (err) { resolve(extraLocations(name)); return; }
      const list = String(out).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      const pick = isWin ? (list.find(p => /\.exe$/i.test(p)) || list.find(p => /\.(cmd|bat)$/i.test(p)) || null) : list[0] || null;
      whichCache[name] = pick || extraLocations(name); resolve(whichCache[name]);
    });
  });
}
function extraLocations(name) {
  if (!isWin) return null;
  const home = process.env.USERPROFILE || '';
  const c = [
    path.join(home, '.local', 'bin', name + '.exe'),
    path.join(process.env.APPDATA || '', 'npm', name + '.cmd'),
    path.join(process.env.LOCALAPPDATA || '', 'Programs', name, name + '.exe')
  ];
  return c.find(p => { try { return fs.existsSync(p); } catch (e) { return false; } }) || null;
}

/* jalankan program; untuk .cmd di Windows guna cmd.exe dengan argumen berpetik */
function run(file, args = [], opts = {}) {
  return new Promise((resolve) => {
    let cmd = file, a = args, o = { cwd: opts.cwd, env: Object.assign({}, process.env, opts.env || {}), windowsHide: true };
    if (isWin && /\.(cmd|bat)$/i.test(file)) {
      cmd = process.env.ComSpec || 'cmd.exe';
      const q = s => '"' + String(s).replace(/"/g, '""') + '"';
      a = ['/d', '/s', '/c', '"' + [q(file)].concat(args.map(q)).join(' ') + '"'];
      o.windowsVerbatimArguments = true;
    }
    let out = '', err = '', done = false;
    let p;
    try { p = spawn(cmd, a, o); } catch (e) { resolve({ code: -1, stdout: '', stderr: e.message }); return; }
    const timer = opts.timeout ? setTimeout(() => { if (!done) { try { killTree(p); } catch (e) {} err += '\n[tamat masa]'; } }, opts.timeout) : 0;
    p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
    p.stdout.on('data', d => { out += d; if (opts.onStdout) opts.onStdout(d); });
    p.stderr.on('data', d => { err += d; });
    p.on('error', e => { if (!done) { done = true; clearTimeout(timer); resolve({ code: -1, stdout: out, stderr: e.message }); } });
    p.on('close', code => { if (!done) { done = true; clearTimeout(timer); resolve({ code, stdout: out, stderr: err }); } });
    if (opts.input != null) { p.stdin.on('error', () => {}); p.stdin.end(opts.input); } else p.stdin.end();
    if (opts.onSpawn) opts.onSpawn(p);
  });
}

function killTree(p) {
  if (isWin && p.pid) execFile('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {});
  else p.kill('SIGTERM');
}

async function download(url, dest, onProgress) {
  const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'LekirHub/1.0' } });
  if (!res.ok) throw new Error(`Muat turun gagal (${res.status}) ${url}`);
  const total = +res.headers.get('content-length') || 0;
  const tmp = dest + '.part';
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const f = fs.createWriteStream(tmp);
  let got = 0, lastPct = -1;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    got += value.length;
    if (!f.write(Buffer.from(value))) await new Promise(r => f.once('drain', r));
    const pct = total ? Math.floor(got * 100 / total) : -1;
    if (onProgress && pct !== lastPct) { lastPct = pct; onProgress(pct, got, total); }
  }
  await new Promise((r, j) => f.end(e => e ? j(e) : r()));
  fs.renameSync(tmp, dest);
  return dest;
}

const pad = n => String(n).padStart(2, '0');
function stamp(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.${pad(d.getMinutes())}`; }
function hms(sec) { sec = Math.max(0, Math.floor(sec)); return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}`; }
function safeName(s) { return String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Lekir'; }

module.exports = { which, run, killTree, download, stamp, hms, safeName, isWin, pad };
