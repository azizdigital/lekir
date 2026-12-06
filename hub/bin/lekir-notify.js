#!/usr/bin/env node
/* Lekir Hub · hook Claude Code ("Stop" dan "Notification").
   Bila Claude Code selesai kerja atau perlukan perhatian, Lekir beritahu awak di phone.
   Dipasang oleh: npm run setup-claude. Tidak pernah menghalang Claude Code (sentiasa keluar 0). */
'use strict';
const path = require('path');
const api = require('../src/localapi');

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { input += d; });
process.stdin.on('end', run);
setTimeout(run, 3000);

let done = false;
if (process.env.LEKIR_HUB_CHILD) process.exit(0);   // kerja yang dimulakan oleh hub sendiri
async function run() {
  if (done) return; done = true;
  let j = {}; try { j = JSON.parse(input || '{}'); } catch (e) { return process.exit(0); }   // input separuh (stdin lambat): abaikan, jangan lapor salah
  const project = j.cwd ? path.basename(j.cwd) : '';
  let text;
  if (j.hook_event_name === 'Notification') text = j.message || 'Claude Code perlukan perhatian awak.';
  else if (j.hook_event_name === 'Stop' && j.stop_hook_active) return process.exit(0);
  else text = `Claude Code dah siap${project ? ' dengan ' + project : ''}.`;
  try { await api.post('alert', { title: 'Claude Code', text, level: 'info' }, 3000); } catch (e) { /* hub tidak berjalan: abaikan */ }
  process.exit(0);
}
