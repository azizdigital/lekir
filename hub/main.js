/* Lekir Hub · aplikasi Electron (Windows). Jalankan: npm install, kemudian npm start.
   Tetingkap: Panel Hub (pairing QR, peranti, deck, Claude Code, mesyuarat, tetapan) dan Muka Lekir desktop. */
'use strict';
const { app, BrowserWindow, Tray, Menu, ipcMain, dialog, shell, safeStorage, protocol, net: enet, globalShortcut, Notification, nativeImage, session, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const url = require('url');
const QRCode = require('qrcode');

/* satu Hub sahaja (installer, portable atau dari kod): kunci diambil SEBELUM fail penunjuk ditulis/dipadam */
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }

/* ---------- versi portable: data di pendrive jika ada folder "LekirHub-data" di sebelah .exe ---------- */
(function portableData() {
  const exeDir = process.env.PORTABLE_EXECUTABLE_DIR;
  const appData = process.env.APPDATA || path.join(require('os').homedir(), 'AppData', 'Roaming');
  const ptrFile = path.join(appData, 'LekirHub', 'data-location.json');
  const d = exeDir && path.join(exeDir, 'LekirHub-data');
  if (d && fs.existsSync(d)) {
    process.env.LEKIR_HUB_DATA = path.join(d, 'hub');
    process.env.LEKIR_HUB_DOCS = path.join(d, 'Dokumen');
    process.env.LEKIR_HUB_PORTABLE = '1';
    try { fs.mkdirSync(path.dirname(ptrFile), { recursive: true }); fs.writeFileSync(ptrFile, JSON.stringify({ dataDir: process.env.LEKIR_HUB_DATA, docsDir: process.env.LEKIR_HUB_DOCS, exe: process.env.PORTABLE_EXECUTABLE_FILE, at: new Date().toISOString() }, null, 2)); } catch (e) {}
  } else {
    try { fs.unlinkSync(ptrFile); } catch (e) {}   // bukan mod pendrive: guna data dalam PC
  }
})();

const paths = require('./src/paths');
/* ralat tidak dijangka: catat dalam Log panel dan fail, jangan tutup Hub senyap-senyap */
const crashLog = (kind, e) => {
  const msg = `${kind}: ${(e && (e.stack || e.message)) || e}`;
  try { require('fs').appendFileSync(require('path').join(paths.dataDir, 'ralat.log'), new Date().toISOString() + ' ' + msg + '\n'); } catch (x) {}
  try { if (typeof hub !== 'undefined' && hub) hub.log(msg.split('\n')[0].slice(0, 200), 'warn'); else console.error(msg); } catch (x) {}
};
process.on('uncaughtException', e => crashLog('Ralat', e));
process.on('unhandledRejection', e => crashLog('Ralat (janji)', e));
const config = require('./src/config');
const cert = require('./src/cert');
const net = require('./src/net');
const { PC } = require('./src/pc');
const { Claude } = require('./src/claude');
const { Whisper } = require('./src/whisper');
const { Email } = require('./src/email');
const { OBS } = require('./src/obs');
const { Jobs } = require('./src/jobs');
const { Focus } = require('./src/focus');
const { Hub, VERSION } = require('./src/server');
const ai = require('./src/ai');

/* app Lekir (web): dalam repo = ../app; selepas dibungkus (npm run dist) = resources/lekir-app */
const APP_DIR = app.isPackaged ? path.join(process.resourcesPath, 'lekir-app') : path.join(__dirname, '..', 'app');
const ICON = path.join(__dirname, 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon-192.png');
const TRAY_ICON = path.join(__dirname, 'assets', 'tray-32.png');
const HIDDEN = process.argv.includes('--hidden');

app.setName('Lekir Hub');
app.setPath('userData', path.join(paths.dataDir, 'electron'));
if (process.platform === 'win32') app.setAppUserModelId('my.lekir.hub');

protocol.registerSchemesAsPrivileged([{ scheme: 'lekir', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

let tray = null, panel = null, face = null, hub = null, pc = null, claude = null, whisper = null, email = null, obs = null, jobs = null, focus = null, certInfo = null;
let facePeer = null, quitting = false;

function send(win, ch, ...args) { if (win && !win.isDestroyed()) win.webContents.send(ch, ...args); }
function toPanel(ch, ...args) { send(panel, ch, ...args); }

/* ---------- tetingkap ---------- */
function openPanel(tab) {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); if (tab) send(panel, 'tab', tab); return; }
  panel = new BrowserWindow({
    width: 1100, height: 760, minWidth: 820, minHeight: 600, title: 'Lekir Hub', icon: ICON, backgroundColor: '#070B10', show: !HIDDEN || !!tab,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload-panel.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  panel.loadFile(path.join(__dirname, 'ui', 'panel.html'), tab ? { hash: tab } : undefined);
  panel.on('close', e => { if (!quitting) { e.preventDefault(); panel.hide(); } });
  panel.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https?:/.test(u)) shell.openExternal(u); return { action: 'deny' }; });
}

function openFace() {
  if (face && !face.isDestroyed()) { face.show(); face.focus(); return; }
  face = new BrowserWindow({
    width: 460, height: 780, minWidth: 320, minHeight: 420, title: 'Lekir', icon: ICON, backgroundColor: '#05070A', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload-face.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  face.loadURL('lekir://app/index.html');
  face.webContents.setWindowOpenHandler(({ url: u }) => { if (/^https?:/.test(u)) shell.openExternal(u); return { action: 'deny' }; });
  face.on('closed', () => { if (facePeer) { facePeer.close(); facePeer = null; } face = null; });
}
function toggleFace() { if (face && !face.isDestroyed() && face.isVisible()) face.hide(); else openFace(); }

function buildTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON).resize({ width: 16, height: 16 }));
  tray.setToolTip('Lekir Hub');
  const menu = () => Menu.buildFromTemplate([
    { label: 'Buka panel Lekir Hub', click: () => openPanel() },
    { label: 'Pair phone (QR)', click: () => openPanel('pair') },
    { label: 'Muka Lekir di PC', click: () => openFace() },
    { type: 'separator' },
    { label: `Peranti bersambung: ${hub ? hub.clients.size : 0}`, enabled: false },
    { label: 'Panggil Lekir (phone dengar)', click: () => hub && hub.broadcastOrPrimary({ t: 'command', name: 'listen' }) },
    { type: 'separator' },
    { label: 'Keluar', click: () => { quitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu());
  tray.on('click', () => openPanel());
  tray.on('right-click', () => tray.setContextMenu(menu()));
}

/* ---------- splash HUD (5 saat, bunyi boot) ---------- */
async function showSplash(done) {
  let finished = false; const end = () => { if (!finished) { finished = true; done(); } };
  try {
    const cfg = config.get(), n = await net.summary(cfg), cs = await claude.status(), ws = whisper.status();
    const skillCount = require('./src/skills').list().length;
    const lines = [
      ['Secure link', `TLS · PORT ${cfg.port}`],
      ['Network guard', n.hotspotOn ? 'PC HOTSPOT' : n.trusted ? 'TRUSTED WIFI' : 'USB ONLY', n.hotspotOn || n.trusted ? 'ok' : 'warn'],
      ['PC control', pc.supported ? 'ONLINE' : 'UNSUPPORTED', pc.supported ? 'ok' : 'warn'],
      ['Claude Code', cs.installed ? 'READY' : 'NOT FOUND', cs.installed ? 'ok' : 'warn'],
      ['Claude skills', `${skillCount} LOADED`, skillCount ? 'ok' : 'off'],
      ['Whisper engine', ws.bin && ws.modelReady ? 'READY' : 'NOT INSTALLED', ws.bin && ws.modelReady ? 'ok' : 'off'],
      ['Memory core', `${(cfg.memory.facts || []).length} RECORDS`],
      ['Stream deck', `${(cfg.deck.pages || []).reduce((a, p) => a + (p.buttons || []).length, 0)} BUTTONS`]
    ];
    const data = encodeURIComponent(JSON.stringify({ version: VERSION, lines, hello: 'LEKIR HUB ONLINE', appBase: require('url').pathToFileURL(APP_DIR).href }));
    const win = new BrowserWindow({
      width: 760, height: 440, frame: false, resizable: false, center: true, alwaysOnTop: true, skipTaskbar: true, show: false,
      backgroundColor: '#02070A', icon: ICON,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, autoplayPolicy: 'no-user-gesture-required' }
    });
    win.once('ready-to-show', () => win.show());
    win.on('closed', end);
    win.loadFile(path.join(__dirname, 'ui', 'splash.html'), { hash: data });
    setTimeout(() => { if (!win.isDestroyed()) win.close(); end(); }, 9000);
  } catch (e) { end(); }
}

/* ---------- pengesahan di skrin PC (kebenaran "pc") ---------- */
async function confirmOnPc(text) {
  const win = panel && !panel.isDestroyed() ? panel : null;
  const opts = { type: 'question', buttons: ['Benarkan', 'Tolak'], defaultId: 1, cancelId: 1, title: 'Lekir Hub', message: text, noLink: true };
  if (win) { win.show(); win.focus(); }
  /* tamat 30 s: tutup dialog juga (dulu dialog kekal di skrin walaupun sudah ditolak) */
  const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), 30000);
  opts.signal = ac.signal;
  try { const r = await (win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts)); return r.response === 0 && !ac.signal.aborted; }
  catch (e) { return false; }
  finally { clearTimeout(timer); }
}

function notify(title, body) {
  try { if (Notification.isSupported()) new Notification({ title, body, icon: path.join(__dirname, 'assets', 'icon-192.png') }).show(); } catch (e) {}
}

/* ---------- protokol lekir:// untuk muka desktop (origin selamat, localStorage kekal) ---------- */
function registerProtocol() {
  protocol.handle('lekir', req => {
    const u = new URL(req.url);
    let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep) && file !== APP_DIR) return new Response('forbidden', { status: 403 });
    return enet.fetch(url.pathToFileURL(file).toString());
  });
  const allow = ['media', 'notifications', 'clipboard-sanitized-write', 'fullscreen', 'speaker-selection'];
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    const origin = (details && details.requestingUrl) || wc.getURL();
    cb(origin.startsWith('lekir://') && allow.includes(perm));
  });
  session.defaultSession.setPermissionCheckHandler((wc, perm, origin) => String(origin || '').startsWith('lekir://') && allow.includes(perm));
}

/* ---------- mula ---------- */
async function boot() {
  registerProtocol();
  config.setSafeStorage(safeStorage);
  const cfg = config.load();
  /* pindahkan rahsia lama b64 ke DPAPI bila boleh */
  if (safeStorage.isEncryptionAvailable()) for (const k of config.SECRET_KEYS) { const v = cfg.secrets[k]; if (v && v.startsWith('b64:')) config.setSecret(k, config.getSecret(k)); }

  certInfo = await cert.ensure(cfg.name);
  const log = (t, lvl) => hub ? hub.log(t, lvl) : console.log(t);
  pc = new PC(config.get, confirmOnPc);
  claude = new Claude(config.get, log);
  whisper = new Whisper(config.get, log);
  email = new Email(config.get, config.getSecret, log);
  obs = new OBS(config.get, config.getSecret, log);
  focus = new Focus(config.get);
  jobs = new Jobs(config, async job => {
    const r = await ai.think(`${job.prompt}\n\n(Jawab ringkas dalam Bahasa Melayu santai, sesuai untuk dibacakan oleh Lekir. Maksimum 8 ayat.)`, { claude, getSecret: config.getSecret });
    const target = hub.primary();
    if (target) target.send({ t: 'say', text: r.text.slice(0, 1500), emotion: 'happy' });
    else notify('Lekir · ' + job.label, r.text.slice(0, 250));
    hub.log(`Kerja berjadual siap (${r.via}): ${job.prompt.slice(0, 50)}`);
    toPanel('jobs');
    return r.text;
  }, log);

  hub = new Hub({ config, cert: certInfo, pc, claude, whisper, email, obs, jobs, focus, confirmOnPc });
  hub.on('log', e => toPanel('log', e));
  hub.on('clients', list => { toPanel('clients', list); if (tray) tray.setToolTip(`Lekir Hub · ${list.length} peranti`); });
  hub.on('memory', () => toPanel('memory'));
  hub.on('jobs', () => toPanel('jobs'));
  hub.on('whisper', () => toPanel('whisper'));
  hub.on('busy', b => toPanel('busy', b));
  pc.on('log', l => hub.log(l, 'warn'));

  try { await hub.start(); }
  catch (e) {
    dialog.showErrorBox('Lekir Hub', e.code === 'EADDRINUSE' ? `Port ${cfg.port} atau ${cfg.apiPort} sedang digunakan. Mungkin Lekir Hub sudah berjalan, atau tukar port dalam config.json.` : 'Hub gagal bermula: ' + e.message);
  }
  pc.start(); jobs.start();

  buildTray();
  const afterSplash = () => { openPanel(); if (cfg.startFace) openFace(); };
  if (HIDDEN) afterSplash(); else showSplash(afterSplash);

  try { globalShortcut.register(cfg.faceHotkey || 'CommandOrControl+Alt+K', toggleFace); } catch (e) {}
  try { globalShortcut.register(cfg.dictationHotkey || 'CommandOrControl+Alt+L', () => hub.broadcastOrPrimary({ t: 'command', name: 'listen' })); } catch (e) {}
}

app.on('second-instance', () => openPanel());
app.whenReady().then(boot).then(() => setTimeout(autoFixClaude, 5000)).catch(e => {
  /* contoh: pendrive baca-sahaja, sijil gagal dicipta: beritahu dan keluar (jangan hidup tanpa tray/tetingkap) */
  crashLog('Gagal mula', e);
  try { dialog.showErrorBox('Lekir Hub tak dapat dimulakan', String(e && e.message || e) + '\n\nButiran dalam ralat.log di folder data Hub.'); } catch (x) {}
  app.quit();
});
app.on('window-all-closed', e => { /* kekal di tray */ });
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); try { hub && hub.stop(); pc && pc.stop(); jobs && jobs.stop(); obs && obs.close(); } catch (e) {} });

/* ---------- IPC: muka desktop ---------- */
ipcMain.on('face:open', e => {
  if (!hub) return;
  if (facePeer) facePeer.close();
  const wc = e.sender;
  facePeer = hub.addLocal(s => { if (!wc.isDestroyed()) wc.send('face:link', 'message', s); });
  wc.send('face:link', 'open', '');
});
ipcMain.on('face:send', (e, s) => { if (facePeer && typeof s === 'string') facePeer.receive(s); });

/* ---------- IPC: panel ---------- */
const EDITABLE = ['uiLang', 'name', 'trustedWifi', 'allowHotspot', 'allowUsb', 'permissions', 'shareKeys', 'shared', 'gmailUser', 'obsUrl', 'whisper', 'claude', 'focus', 'startFace', 'apps', 'faceHotkey', 'dictationHotkey'];
function handle(ch, fn) {
  ipcMain.handle(ch, async (e, ...args) => {
    if (!panel || e.sender !== panel.webContents) throw new Error('bukan panel');
    return fn(...args);
  });
}

handle('status', async () => {
  const cfg = config.get();
  const n = await net.summary(cfg);
  return {
    version: VERSION, name: cfg.name, port: cfg.port, fingerprint: certInfo.fingerprint,
    net: n, clients: hub.clientList(),
    claude: await claude.status(), whisper: whisper.status(),
    email: email.configured(), pcSupported: pc.supported, pcReady: pc.ready,
    secrets: Object.fromEntries(config.SECRET_KEYS.map(k => [k, config.hasSecret(k)])),
    autoStart: app.getLoginItemSettings({ path: loginExe(), args: loginArgs() }).openAtLogin,
    dataDir: paths.dataDir, docsDir: paths.docs()
  };
});
handle('config', () => { const c = JSON.parse(JSON.stringify(config.get())); delete c.secrets; delete c.token; delete c.localToken; return c; });
handle('setConfig', patch => {
  const cfg = config.get();
  for (const k of Object.keys(patch || {})) if (EDITABLE.includes(k)) cfg[k] = patch[k];
  config.saveNow();
  if (patch && (patch.shared || patch.shareKeys !== undefined || patch.claude)) for (const c of hub.clients.values()) hub.welcome(c);
  return true;
});
handle('setSecret', (k, v) => { config.setSecret(k, String(v || '').trim()); return true; });
handle('qr', async () => {
  const cfg = config.get();
  const p = await net.pairUrls(cfg);
  const payload = { v: 1, n: cfg.name, u: p.urls, f: certInfo.fingerprint, k: cfg.token };
  const d = Buffer.from(JSON.stringify(payload)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const text = 'lekir://pair?d=' + d;
  const dataUrl = await QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 2, width: 360, color: { dark: '#05070A', light: '#FFFFFF' } });
  return { dataUrl, urls: p.urls, ssid: p.ssid, trusted: p.trusted, fingerprint: certInfo.fingerprint };
});
handle('rotateToken', () => { config.rotateToken(); for (const c of [...hub.clients.values()]) if (c.via !== 'local') c.close(); hub.log('Token ditukar: semua phone perlu pair semula'); return true; });
handle('regenCert', async () => {
  certInfo = await cert.regenerate(config.get().name);
  /* guna sijil baharu SEKARANG supaya cap jari dalam QR sepadan dengan pelayan (dulu perlu mula semula) */
  try { hub.https.setSecureContext({ key: certInfo.key, cert: certInfo.cert }); hub.cert = certInfo; hub.log('Sijil baru digunakan: pair semula semua phone dengan QR baharu'); }
  catch (e) { hub.log('Sijil baru dijana: mulakan semula hub, kemudian pair semula semua phone'); }
  return certInfo.fingerprint;
});
handle('kick', key => { const c = hub.clients.get(key); if (c) c.close(); return true; });
handle('block', deviceId => { const cfg = config.get(); if (!cfg.blockedDevices.includes(deviceId)) cfg.blockedDevices.push(deviceId); const cl = [...hub.clients.values()].find(c => c.deviceId === deviceId); if (cl) { cfg.devices[deviceId] = cfg.devices[deviceId] || {}; cfg.devices[deviceId].name = cl.name; } config.saveNow(); for (const c of [...hub.clients.values()]) if (c.deviceId === deviceId) c.close(); return true; });
handle('unblock', deviceId => { const cfg = config.get(); cfg.blockedDevices = cfg.blockedDevices.filter(d => d !== deviceId); config.saveNow(); return true; });
handle('logs', () => hub.logs);
handle('say', text => { hub.broadcastOrPrimary({ t: 'say', text: String(text).slice(0, 1000), emotion: 'happy' }); return true; });
handle('command', (name, extra) => { hub.broadcast(Object.assign({ t: 'command', name }, extra || {})); return true; });

handle('deck:get', () => config.get().deck);
handle('deck:save', deck => {
  if (!deck || !Array.isArray(deck.pages)) throw new Error('deck tidak sah');
  const ids = new Set();
  for (const p of deck.pages) for (const b of p.buttons || []) { if (!b.id || ids.has(b.id)) b.id = 'b' + Math.random().toString(36).slice(2, 8); ids.add(b.id); }
  config.get().deck = deck; config.saveNow(); hub.pushDeck(); return true;
});
handle('deck:reset', () => { config.get().deck = require('./src/deck-default').defaultDeck(); config.saveNow(); hub.pushDeck(); return config.get().deck; });
handle('deck:press', id => hub.pressDeck(id, null));
handle('obs:scenes', () => obs.scenes());
handle('pc:test', (cmd, arg) => pc.run(cmd, arg, 'panel'));
handle('pc:apps', () => pc.raw('list_apps', '', 30000));

handle('claude:status', () => claude.status(true));
handle('skills:list', () => require('./src/skills').list(true).map(s => ({ name: s.name, description: s.description, source: s.source })));
handle('claude:ask', q => claude.ask({ system: 'You are Lekir, a friendly Malaysian companion robot. Reply briefly in the user\'s language.', prompt: 'Owner: ' + q }));
/* Claude Code jalankan MCP/hook dengan Node dari laluan TETAP. Versi portable ekstrak ke folder sementara
   yang berubah, jadi salin fail Hub ke folder data (sekali setiap versi) dan daftar laluan itu. */
function claudeRoot() {
  if (!app.isPackaged || !process.env.PORTABLE_EXECUTABLE_DIR) return __dirname;
  const dest = paths.file('runtime'), mark = path.join(dest, '.version');
  try {
    if (!fs.existsSync(mark) || fs.readFileSync(mark, 'utf8') !== VERSION + '|' + app.getAppPath()) {
      fs.rmSync(dest, { recursive: true, force: true });
      fs.cpSync(app.getAppPath(), dest, { recursive: true });
      fs.writeFileSync(mark, VERSION + '|' + app.getAppPath());
    }
    return dest;
  } catch (e) { console.warn('salin runtime:', e.message); return __dirname; }
}
/* portable dipindah (huruf pemacu pendrive berubah): daftar semula laluan Claude Code jika dulu pernah disambung */
function autoFixClaude() {
  if (!app.isPackaged || !process.env.PORTABLE_EXECUTABLE_DIR) return;
  try {
    const f = path.join(require('os').homedir(), '.claude', 'settings.json');
    if (!fs.existsSync(f)) return;
    const raw = fs.readFileSync(f, 'utf8'), root = claudeRoot();
    if (raw.includes('lekir-notify') && !raw.includes(JSON.stringify(path.join(root, 'bin', 'lekir-notify.js')).slice(1, -1))) {
      process.env.LEKIR_HUB_ROOT = root;
      require('./bin/setup-claude').setup({ quiet: true }).then(r => console.log('Claude Code disambung semula:', r.ok)).catch(() => {});
    }
  } catch (e) {}
}
handle('claude:setup', async () => {
  process.env.LEKIR_HUB_ROOT = claudeRoot();
  const { setup } = require('./bin/setup-claude');
  return setup({ quiet: true });
});
handle('email:test', () => email.test());

handle('whisper:status', () => whisper.status());
handle('whisper:install', async () => { await whisper.install(t => toPanel('progress', 'whisper', t)); return whisper.status(); });
handle('whisper:list', () => whisper.list());
handle('whisper:transcribe', async file => { const out = await whisper.transcribeFile(file, t => toPanel('progress', 'whisper', t)); return out; });
handle('whisper:summarise', file => hub.summarise(file));

handle('jobs:list', () => jobs.list());
handle('jobs:add', (when, prompt) => jobs.add({ when, prompt }));
handle('jobs:remove', id => { jobs.remove(id); return true; });
handle('jobs:toggle', (id, on) => { jobs.toggle(id, on); return true; });
handle('jobs:run', id => { jobs.runNow(id); return true; });

handle('memory:get', () => config.get().memory.facts || []);
handle('memory:remove', text => {
  const mem = config.get().memory; const { norm } = require('./src/server');
  mem.facts = (mem.facts || []).filter(f => norm(f.text) !== norm(text));
  mem.tomb = (mem.tomb || []).concat({ t: norm(text), at: Date.now() });
  config.saveNow(); hub.broadcast({ t: 'memory', facts: mem.facts, replace: true }); return true;
});

handle('open', what => {
  const target = what === 'data' ? paths.dataDir : what === 'docs' ? paths.ensure(paths.docs()) : what === 'meetings' ? paths.ensure(paths.docs('Mesyuarat')) : what;
  if (typeof target === 'string' && fs.existsSync(target)) return shell.openPath(target);
  return 'tiada';
});
handle('openUrl', u => { if (/^https:\/\//.test(u)) shell.openExternal(u); return true; });
handle('copy', t => { clipboard.writeText(String(t)); return true; });
handle('face', () => { openFace(); return true; });
const loginArgs = () => app.isPackaged ? ['--hidden'] : [path.resolve(__dirname), '--hidden'];
/* portable: process.execPath ialah salinan sementara dalam %TEMP% (dipadam bila tutup), jadi guna exe sebenar */
const loginExe = () => process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
handle('autoStart', on => { app.setLoginItemSettings({ openAtLogin: !!on, path: loginExe(), args: loginArgs() }); return app.getLoginItemSettings({ path: loginExe(), args: loginArgs() }).openAtLogin; });
handle('quit', () => { quitting = true; app.quit(); });
