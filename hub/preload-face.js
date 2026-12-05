/* Lekir Hub · jambatan untuk muka Lekir desktop (app/ yang sama seperti di phone). */
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lekirDesktop', {
  linkSend: s => ipcRenderer.send('face:send', String(s)),
  linkOpen: () => ipcRenderer.send('face:open'),
  onLink: cb => ipcRenderer.on('face:link', (e, type, data) => cb(type, data))
});
