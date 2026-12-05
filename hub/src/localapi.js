/* Lekir Hub · klien API tempatan (digunakan oleh pelayan MCP dan hook Claude Code). */
'use strict';
const fs = require('fs');
const http = require('http');
const paths = require('./paths');

function info() {
  try { return JSON.parse(fs.readFileSync(paths.localApiFile, 'utf8')); }
  catch (e) { throw new Error('Lekir Hub belum pernah dijalankan di PC ini (tiada ' + paths.localApiFile + ')'); }
}
function post(action, body = {}, timeout = 8000) {
  const { port, token } = info();
  const data = JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/' + action, method: 'POST', timeout,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data), 'x-lekir-token': token } }, res => {
      let out = ''; res.setEncoding('utf8');
      res.on('data', d => { out += d; });
      res.on('end', () => { let j = {}; try { j = JSON.parse(out); } catch (e) {} res.statusCode === 200 ? resolve(j) : reject(new Error(j.error || 'HTTP ' + res.statusCode)); });
    });
    req.on('timeout', () => req.destroy(new Error('Lekir Hub tidak menjawab')));
    req.on('error', e => reject(e.code === 'ECONNREFUSED' ? new Error('Lekir Hub tidak berjalan. Buka Lekir Hub dulu.') : e));
    req.end(data);
  });
}
module.exports = { post, info };
