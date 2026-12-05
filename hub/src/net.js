/* Lekir Hub · rangkaian. Hub hanya terima phone bila:
   - sambungan USB (adb reverse -> 127.0.0.1), atau
   - phone dalam hotspot PC ini (Windows Mobile Hotspot: 192.168.137.x), atau
   - PC sedang bersambung ke WiFi yang awak tanda "dipercayai".
   Di kafe / WiFi awam: hub tak terima sesiapa melalui WiFi itu. */
'use strict';
const os = require('os');
const { execFile } = require('child_process');

let ssidCache = { at: 0, value: '' };

function ipv4s() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const [name, list] of Object.entries(ifs)) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' && a.family !== 4) continue;
      if (a.internal) continue;
      if (/^169\.254\./.test(a.address)) continue;          // tiada DHCP
      if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|vbox/i.test(name)) continue;
      out.push({ name, address: a.address, netmask: a.netmask, hotspot: isHotspotIp(a.address) });
    }
  }
  return out;
}

function isHotspotIp(ip) { return /^192\.168\.137\./.test(ip); }
function isLoopback(ip) { return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'; }
function clean(ip) { return String(ip || '').replace(/^::ffff:/, ''); }

/* nama WiFi semasa (Windows: netsh) */
function currentSsid() {
  return new Promise(resolve => {
    if (Date.now() - ssidCache.at < 8000) return resolve(ssidCache.value);
    if (process.platform !== 'win32') {
      execFile('nmcli', ['-t', '-f', 'active,ssid', 'dev', 'wifi'], { timeout: 4000 }, (err, out) => {
        const m = !err && String(out).split('\n').find(l => l.startsWith('yes:'));
        ssidCache = { at: Date.now(), value: m ? m.slice(4).trim() : '' }; resolve(ssidCache.value);
      });
      return;
    }
    execFile('netsh', ['wlan', 'show', 'interfaces'], { timeout: 4000, windowsHide: true }, (err, out) => {
      let ssid = '';
      if (!err) {
        /* baris SSID hanya wujud bila bersambung (BSSID tak sepadan kerana ^\s*SSID) */
        const m = String(out).match(/^\s*SSID\s*:\s*(.+)$/m);
        if (m) ssid = m[1].trim();
      }
      ssidCache = { at: Date.now(), value: ssid }; resolve(ssid);
    });
  });
}

function sameSubnet(a, b, mask) {
  const n = s => s.split('.').reduce((x, y) => (x << 8) + (+y), 0) >>> 0;
  try { return (n(a) & n(mask)) === (n(b) & n(mask)); } catch (e) { return false; }
}

/* adakah alamat phone ini dibenarkan? */
async function allowed(remoteIp, cfg) {
  const ip = clean(remoteIp);
  if (isLoopback(ip)) return { ok: !!cfg.allowUsb, via: 'usb', why: cfg.allowUsb ? '' : 'USB dimatikan' };
  if (isHotspotIp(ip)) return { ok: !!cfg.allowHotspot, via: 'hotspot', why: cfg.allowHotspot ? '' : 'hotspot dimatikan' };
  const ssid = await currentSsid();
  const trusted = ssid && (cfg.trustedWifi || []).some(s => s.toLowerCase() === ssid.toLowerCase());
  if (!trusted) return { ok: false, via: 'wifi', why: ssid ? `WiFi "${ssid}" bukan WiFi dipercayai` : 'WiFi tidak dikenali' };
  /* alamat mesti dalam subnet WiFi itu juga, bukan dari rangkaian lain (contoh VPN) */
  const inLan = ipv4s().some(a => !a.hotspot && sameSubnet(ip, a.address, a.netmask));
  return { ok: inLan, via: 'wifi', ssid, why: inLan ? '' : 'alamat di luar rangkaian WiFi' };
}

/* alamat untuk QR: hotspot dulu, kemudian WiFi dipercayai, akhir sekali USB */
async function pairUrls(cfg) {
  const urls = [];
  const ssid = await currentSsid();
  const trusted = ssid && (cfg.trustedWifi || []).some(s => s.toLowerCase() === ssid.toLowerCase());
  for (const a of ipv4s()) {
    if (a.hotspot && cfg.allowHotspot) urls.push(`wss://${a.address}:${cfg.port}/link`);
  }
  if (trusted) for (const a of ipv4s()) if (!a.hotspot) urls.push(`wss://${a.address}:${cfg.port}/link`);
  if (cfg.allowUsb) urls.push(`wss://127.0.0.1:${cfg.port}/link`);
  return { urls, ssid, trusted: !!trusted };
}

async function summary(cfg) {
  const ssid = await currentSsid();
  const trusted = !!ssid && (cfg.trustedWifi || []).some(s => s.toLowerCase() === ssid.toLowerCase());
  const list = ipv4s();
  return { ssid, trusted, ips: list, hotspotOn: list.some(a => a.hotspot) };
}

module.exports = { ipv4s, currentSsid, allowed, pairUrls, summary, isLoopback, clean };
