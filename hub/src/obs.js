/* Lekir Hub · OBS Studio melalui obs-websocket v5 (OBS 28+ sudah ada; hidupkan di Tools › WebSocket Server Settings). */
'use strict';
const crypto = require('crypto');
const WebSocket = require('ws');

class OBS {
  constructor(getCfg, getSecret, log) { this.getCfg = getCfg; this.getSecret = getSecret; this.log = log || (() => {}); this.ws = null; this.ready = null; this.pending = new Map(); this.seq = 1; }
  connect() {
    if (this.ready) return this.ready;
    this.ready = new Promise((resolve, reject) => {
      const ws = new WebSocket(this.getCfg().obsUrl || 'ws://127.0.0.1:4455');
      const fail = e => { this.ws = null; this.ready = null; reject(new Error('OBS tidak dapat dihubungi. Pastikan OBS dibuka dan WebSocket Server dihidupkan.')); };
      const t = setTimeout(() => { try { ws.terminate(); } catch (e) {} fail(); }, 5000);
      ws.on('error', fail);
      ws.on('close', () => { this.ws = null; this.ready = null; for (const [, p] of this.pending) p.reject(new Error('OBS terputus')); this.pending.clear(); });
      ws.on('message', raw => {
        let m; try { m = JSON.parse(raw); } catch (e) { return; }
        if (m.op === 0) {
          const d = { rpcVersion: 1, eventSubscriptions: 0 };
          if (m.d.authentication) {
            const pass = this.getSecret('obsPass');
            if (!pass) { clearTimeout(t); ws.close(); this.ready = null; reject(new Error('OBS minta kata laluan. Isi di panel Hub › Tetapan.')); return; }
            const secret = crypto.createHash('sha256').update(pass + m.d.authentication.salt).digest('base64');
            d.authentication = crypto.createHash('sha256').update(secret + m.d.authentication.challenge).digest('base64');
          }
          ws.send(JSON.stringify({ op: 1, d }));
        } else if (m.op === 2) { clearTimeout(t); this.ws = ws; resolve(ws); }
        else if (m.op === 7) {
          const p = this.pending.get(m.d.requestId); if (!p) return;
          this.pending.delete(m.d.requestId);
          m.d.requestStatus && m.d.requestStatus.result ? p.resolve(m.d.responseData || {}) : p.reject(new Error('OBS: ' + ((m.d.requestStatus && m.d.requestStatus.comment) || 'gagal')));
        }
      });
    });
    return this.ready;
  }
  async request(requestType, requestData) {
    if ((this.getCfg().permissions || {}).obs === 'off') throw new Error('Kebenaran OBS dimatikan di Hub');
    const ws = await this.connect();
    const requestId = String(this.seq++);
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      setTimeout(() => { if (this.pending.has(requestId)) { this.pending.delete(requestId); reject(new Error('OBS tidak menjawab')); } }, 8000);
      ws.send(JSON.stringify({ op: 6, d: { requestType, requestId, requestData: requestData || {} } }));
    });
  }
  async scenes() { const r = await this.request('GetSceneList'); return (r.scenes || []).map(s => s.sceneName).reverse(); }
  close() { if (this.ws) try { this.ws.close(); } catch (e) {} }
}
const OBS_TEXT = {
  ToggleRecord: r => r.outputActive ? 'Rakaman OBS bermula' : 'Rakaman OBS dihentikan',
  ToggleStream: r => r.outputActive ? 'Live OBS bermula' : 'Live OBS dihentikan',
  ToggleRecordPause: () => 'Rakaman OBS dijeda / disambung',
  SetCurrentProgramScene: (r, d) => `Scene: ${d && d.sceneName}`,
  ToggleInputMute: r => r.inputMuted ? 'Mic OBS disenyapkan' : 'Mic OBS dibuka'
};
module.exports = { OBS, OBS_TEXT };
