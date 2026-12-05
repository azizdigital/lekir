/* Lekir Hub · jambatan untuk panel. Hanya saluran yang disenaraikan dibenarkan. */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const CALLS = ['status', 'config', 'setConfig', 'setSecret', 'qr', 'rotateToken', 'regenCert', 'kick', 'block', 'unblock', 'logs', 'say', 'command',
  'deck:get', 'deck:save', 'deck:reset', 'deck:press', 'obs:scenes', 'pc:test', 'pc:apps',
  'claude:status', 'skills:list', 'claude:ask', 'claude:setup', 'email:test',
  'whisper:status', 'whisper:install', 'whisper:list', 'whisper:transcribe', 'whisper:summarise',
  'jobs:list', 'jobs:add', 'jobs:remove', 'jobs:toggle', 'jobs:run', 'memory:get', 'memory:remove',
  'open', 'openUrl', 'copy', 'face', 'autoStart', 'quit'];
const EVENTS = ['log', 'clients', 'memory', 'jobs', 'whisper', 'busy', 'progress', 'tab'];
contextBridge.exposeInMainWorld('hub', {
  call: (ch, ...args) => CALLS.includes(ch) ? ipcRenderer.invoke(ch, ...args) : Promise.reject(new Error('saluran tidak dibenarkan')),
  on: (ev, cb) => { if (EVENTS.includes(ev)) ipcRenderer.on(ev, (e, ...a) => cb(...a)); }
});
