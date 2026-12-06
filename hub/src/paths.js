/* Lekir Hub · lokasi data. Dikongsi oleh Electron, pelayan MCP dan skrip hook (yang berjalan di luar Electron). */
'use strict';
const os = require('os');
const path = require('path');
const fs = require('fs');

function appData() {
  if (process.env.LEKIR_HUB_DATA) return path.dirname(process.env.LEKIR_HUB_DATA);
  if (process.platform === 'win32') return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support');
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
}

/* Mod data pendrive (versi portable): Hub tulis fail penunjuk dalam %APPDATA%\LekirHub supaya
   pelayan MCP dan hook Claude Code (yang berjalan di luar Hub) jumpa data di pendrive. */
const POINTER = path.join(appData(), 'LekirHub', 'data-location.json');
function pointer() {
  if (process.env.LEKIR_HUB_DATA) return null;
  try { const p = JSON.parse(fs.readFileSync(POINTER, 'utf8')); if (p && p.dataDir && fs.existsSync(p.dataDir)) return p; } catch (e) {}
  return null;
}
const ptr = pointer();
const dataDir = process.env.LEKIR_HUB_DATA || (ptr && ptr.dataDir) || path.join(appData(), 'LekirHub');

function docsDir() {
  if (process.env.LEKIR_HUB_DOCS) return process.env.LEKIR_HUB_DOCS;
  if (ptr && ptr.docsDir) return ptr.docsDir;
  const base = path.join(os.homedir(), 'Documents');
  return path.join(fs.existsSync(base) ? base : os.homedir(), 'Lekir');
}

function ensure(dir) { fs.mkdirSync(dir, { recursive: true }); return dir; }

module.exports = {
  dataDir,
  pointerFile: POINTER,
  docsRoot: () => docsDir(),
  portableData: !!(process.env.LEKIR_HUB_DATA && process.env.LEKIR_HUB_PORTABLE),
  ensure,
  file: (...p) => path.join(dataDir, ...p),
  docs: (...p) => path.join(docsDir(), ...p),
  /* fail ini dibaca oleh mcp/lekir-mcp.js dan bin/lekir-notify.js untuk sampai ke API tempatan */
  localApiFile: path.join(dataDir, 'local-api.json')
};
