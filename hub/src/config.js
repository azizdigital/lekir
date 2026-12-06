/* Lekir Hub · tetapan. Disimpan dalam %APPDATA%\LekirHub\config.json.
   Kunci API dan kata laluan disulitkan dengan safeStorage Windows (DPAPI) bila ada. */
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const os = require('os');
const paths = require('./paths');
const { defaultDeck } = require('./deck-default');

const SECRET_KEYS = ['geminiKey', 'groqKey', 'gmailPass', 'obsPass'];
const FILE = paths.file('config.json');

const DEFAULTS = () => ({
  name: os.hostname() || 'PC',
  port: 8787,
  apiPort: 8788,
  token: crypto.randomBytes(24).toString('hex'),
  localToken: crypto.randomBytes(24).toString('hex'),
  /* rangkaian yang dibenarkan */
  trustedWifi: [],          // nama WiFi (SSID) yang awak percaya, contoh rumah
  allowHotspot: true,       // hotspot PC sendiri (Windows Mobile Hotspot, 192.168.137.x)
  allowUsb: true,           // kabel USB (adb reverse) -> 127.0.0.1
  blockedDevices: [],
  /* kebenaran kawalan PC: allow | pc (tanya di skrin PC juga) | off */
  permissions: {
    media: 'allow', volume: 'allow', mic: 'allow', lock: 'allow', screenshot: 'allow',
    open_app: 'allow', open_url: 'allow', type_text: 'allow', keys: 'allow',
    shutdown: 'off', restart: 'off', email: 'allow', dev: 'allow', obs: 'allow', claude: 'allow'
  },
  shareKeys: true,          // hantar kunci Gemini/Groq hub ke phone yang belum ada kunci
  shared: { userName: '', liveVoice: '' },
  gmailUser: '',
  obsUrl: 'ws://127.0.0.1:4455',
  whisper: { model: 'small', lang: 'auto', threads: 0, binUrl: '', binPath: '', prompt: 'Mesyuarat dalam Bahasa Melayu dan English.', autoSummary: false, summariseUploads: true },
  claude: { enabled: true, model: '', chatTools: 'WebSearch,WebFetch', reposDir: '', skills: true },
  focus: { distract: ['youtube', 'facebook', 'tiktok', 'instagram', 'netflix', 'twitter', 'x', 'reddit', 'steam', 'shopee', 'lazada', 'twitch'] },
  uiLang: 'ms',             // bahasa panel: ms | en
  dictationHotkey: 'CommandOrControl+Alt+L',
  faceHotkey: 'CommandOrControl+Alt+K',
  startFace: false,
  apps: null,               // null = guna senarai dalam app Lekir
  deck: defaultDeck(),
  jobs: [],
  memory: { facts: [] },
  devices: {},
  secrets: {}
});

let safe = null;            // safeStorage Electron (diset oleh main.js)
let cfg = null;
let saveTimer = 0;

function merge(base, over) {
  for (const k of Object.keys(over || {})) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) merge(base[k], over[k]);
    else base[k] = over[k];
  }
  return base;
}

function load() {
  paths.ensure(paths.dataDir);
  let disk = {};
  try { disk = JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch (e) {
    if (e.code !== 'ENOENT') {   // fail rosak: simpan salinan dan cuba sandaran (dulu semua tetapan ditimpa dengan lalai)
      try { fs.copyFileSync(FILE, FILE + '.rosak-' + Date.now()); } catch (x) {}
      try { disk = JSON.parse(fs.readFileSync(FILE + '.bak', 'utf8')); console.error('config.json rosak: guna config.json.bak'); } catch (x) { console.error('config.json rosak dan tiada sandaran: guna tetapan lalai'); }
    }
  }
  cfg = merge(DEFAULTS(), disk);
  if (!disk.token) saveNow();
  writeLocalApi();
  return cfg;
}

function saveNow() {
  clearTimeout(saveTimer);
  paths.ensure(paths.dataDir);
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2));
  try { if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.bak'); } catch (e) {}
  fs.renameSync(tmp, FILE);
  writeLocalApi();
}
function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 300); }

function writeLocalApi() {
  fs.writeFileSync(paths.localApiFile, JSON.stringify({ port: cfg.apiPort, token: cfg.localToken }, null, 2));
}

function setSafeStorage(s) { safe = s && s.isEncryptionAvailable && s.isEncryptionAvailable() ? s : null; }

function getSecret(k) {
  const v = cfg.secrets[k];
  if (!v) return '';
  try {
    if (v.startsWith('enc:') && safe) return safe.decryptString(Buffer.from(v.slice(4), 'base64'));
    if (v.startsWith('b64:')) return Buffer.from(v.slice(4), 'base64').toString('utf8');
  } catch (e) { return ''; }
  return '';
}
function setSecret(k, value) {
  if (!SECRET_KEYS.includes(k)) throw new Error('bad secret key');
  if (!value) delete cfg.secrets[k];
  else cfg.secrets[k] = safe ? 'enc:' + safe.encryptString(value).toString('base64') : 'b64:' + Buffer.from(value, 'utf8').toString('base64');
  save();
}
function hasSecret(k) { return !!cfg.secrets[k]; }

function rotateToken() { cfg.token = crypto.randomBytes(24).toString('hex'); saveNow(); return cfg.token; }

module.exports = {
  load, save, saveNow, setSafeStorage, getSecret, setSecret, hasSecret, rotateToken, SECRET_KEYS,
  get: () => cfg,
  DEFAULTS
};
