#!/usr/bin/env node
/* Lekir Hub · semakan pantas tanpa Electron: npm run check */
'use strict';
const util = require('../src/util');
const net = require('../src/net');
const paths = require('../src/paths');
(async () => {
  const v = process.versions.node.split('.').map(Number);
  console.log(`${v[0] >= 20 ? '✓' : '✗'} Node ${process.versions.node} ${v[0] >= 20 ? '' : '(perlukan versi 20 atau lebih baharu)'}`);
  console.log(`${process.platform === 'win32' ? '✓' : '!'} Sistem: ${process.platform} ${process.platform === 'win32' ? '' : '(kawalan PC hanya untuk Windows)'}`);
  for (const p of ['claude', 'git']) { const w = await util.which(p); console.log(`${w ? '✓' : '○'} ${p}: ${w || 'tidak dijumpai (pilihan)'}`); }
  const s = await net.summary({ trustedWifi: [] });
  console.log(`✓ WiFi: ${s.ssid || '(tiada)'} · hotspot PC: ${s.hotspotOn ? 'ya' : 'tidak'}`);
  s.ips.forEach(a => console.log(`  ${a.name}: ${a.address}${a.hotspot ? ' (hotspot)' : ''}`));
  console.log(`✓ Folder data: ${paths.dataDir}`);
})();
