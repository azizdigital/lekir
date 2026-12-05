/* Lekir Hub · ujian hujung-ke-hujung pelayan (tanpa Electron, tanpa Windows). Jalankan: npm test */
'use strict';
const os = require('os'), path = require('path'), fs = require('fs');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'lekirhub-')); process.env.LEKIR_HUB_DATA = DATA;
process.env.HOME = DATA; // docs folder -> temp
const H = path.join(__dirname, '..') + path.sep;
const WebSocket = require(H + 'node_modules/ws');
const EventEmitter = require('events');
const config = require(H + 'src/config'), cert = require(H + 'src/cert');
const { Hub } = require(H + 'src/server'); const { Whisper } = require(H + 'src/whisper'); const { Jobs } = require(H + 'src/jobs'); const { Focus } = require(H + 'src/focus');
const assert = require('assert');
(async () => {
  config.load(); const cfg = config.get(); cfg.port = 18787 + Math.floor(Math.random() * 500); cfg.apiPort = cfg.port + 1000; config.saveNow();
  config.setSecret('geminiKey', 'TESTKEY');
  const c = await cert.ensure('test');
  const pc = new EventEmitter(); pc.state = { media: null }; pc.run = async (cmd, arg) => { if (cmd === 'shutdown') throw new Error('Kebenaran "tutup PC" dimatikan di Hub'); return `done ${cmd} ${arg}`; };
  const claude = { ask: async ({ prompt }) => 'claude says: ' + prompt.slice(0, 20), dev: async () => ({ text: 'changed', devId: 'abc' }), push: async () => 'pushed', call: async () => ({ text: 'x' }) };
  const whisper = new Whisper(config.get, console.log);
  const jobs = new Jobs(config, async () => 'ok', () => {});
  const hub = new Hub({ config, cert: c, pc, claude, whisper, email: { send: async m => 'sent to ' + m.to }, obs: { request: async () => ({ outputActive: true }) }, jobs, focus: new Focus(config.get), confirmOnPc: async () => true });
  hub.on('log', e => process.stdout.write('  log: ' + e.text + '\n'));
  await hub.start();

  function connect(dev, token = cfg.token) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`wss://127.0.0.1:${cfg.port}/link?token=${token}&device=${dev}`, { rejectUnauthorized: false, headers: { 'x-lekir-device': 'Phone ' + dev } });
      const inbox = []; const waiters = [];
      ws.on('upgrade', res => { const fp = require('crypto').createHash('sha256').update(res.socket.getPeerCertificate().raw).digest('hex'); assert.strictEqual(fp, c.fingerprint); });
      ws.on('message', d => { const m = JSON.parse(d); const w = waiters.find(w => w.f(m)); if (w) { waiters.splice(waiters.indexOf(w), 1); w.r(m); } else inbox.push(m); });
      ws.on('open', () => resolve({ ws, inbox, send: o => ws.send(JSON.stringify(o)), wait: (f, ms = 3000) => new Promise((r, j) => { const hit = inbox.find(f); if (hit) { inbox.splice(inbox.indexOf(hit), 1); return r(hit); } const w = { f, r }; waiters.push(w); setTimeout(() => j(new Error('timeout waiting')), ms); }) }));
      ws.on('unexpected-response', (req, res) => reject(new Error('HTTP ' + res.statusCode)));
      ws.on('error', reject);
    });
  }
  // bad token
  await assert.rejects(connect('bad', 'nope'), /401/); console.log('✓ token salah ditolak');
  const A = await connect('A');
  A.send({ t: 'hello', device: { id: 'A', name: 'P30', platform: 'android' } });
  const w = await A.wait(m => m.t === 'welcome'); assert.strictEqual(w.shared.geminiKey, 'TESTKEY'); assert.ok(w.deck.pages.length >= 3); assert.ok(!w.deck.pages[0].buttons[0].action); assert.strictEqual(w.whisper, false); console.log('✓ welcome + kunci dikongsi + deck tanpa tindakan');
  A.send({ t: 'pc', reqId: 'r1', cmd: 'volume_up' }); let r = await A.wait(m => m.reqId === 'r1'); assert.ok(r.ok && /volume_up/.test(r.text)); console.log('✓ pc', r.text);
  A.send({ t: 'pc', reqId: 'r2', cmd: 'shutdown' }); r = await A.wait(m => m.reqId === 'r2'); assert.ok(!r.ok && /dimatikan/.test(r.error)); console.log('✓ shutdown ditolak:', r.error);
  A.send({ t: 'deck', reqId: 'r3', id: 'next' }); r = await A.wait(m => m.reqId === 'r3'); assert.ok(r.ok); console.log('✓ deck', r.text);
  A.send({ t: 'deck', reqId: 'r3b', id: 'obs-rec' }); r = await A.wait(m => m.reqId === 'r3b'); assert.ok(r.ok); console.log('✓ deck obs', r.text);
  A.send({ t: 'claude', reqId: 'r4', system: 's', prompt: 'Owner: hello there friend' }); r = await A.wait(m => m.reqId === 'r4'); assert.ok(/claude says/.test(r.text)); console.log('✓ claude');
  A.send({ t: 'email', reqId: 'r5', to: 'a@b.com', subject: 's', body: 'b' }); r = await A.wait(m => m.reqId === 'r5'); assert.ok(r.ok); console.log('✓ email');
  A.send({ t: 'job', reqId: 'r6', op: 'add', when: 'weekdays 08:00', prompt: 'berita teknologi' }); r = await A.wait(m => m.reqId === 'r6'); assert.ok(r.ok && r.id); console.log('✓ job', r.text);
  A.send({ t: 'unknownthing', reqId: 'r7' }); r = await A.wait(m => m.reqId === 'r7'); assert.ok(!r.ok); console.log('✓ unknown ->', r.error);

  // memory sync between two phones, including delete propagation
  A.send({ t: 'memory', op: 'set', facts: [{ text: 'Suka kopi', at: 1 }, { text: 'PIN rumah 1234', secret: true, at: 2 }] });
  let mm = await A.wait(m => m.t === 'memory' && m.replace); assert.strictEqual(mm.facts.length, 2);
  const B = await connect('B'); B.send({ t: 'hello', device: { id: 'B', name: 'Tab', platform: 'android' } });
  const wb = await B.wait(m => m.t === 'welcome'); assert.strictEqual(wb.memory.facts.length, 2); assert.strictEqual(wb.peers, 2);
  B.send({ t: 'memory', op: 'set', facts: wb.memory.facts.concat([{ text: 'Kucing nama Oyen', at: 3 }]) });
  mm = await A.wait(m => m.t === 'memory' && m.replace && m.facts.length === 3); console.log('✓ ingatan dikongsi (3 fakta)');
  B.send({ t: 'memory', op: 'set', facts: mm.facts.filter(f => f.text !== 'Suka kopi') });
  mm = await A.wait(m => m.t === 'memory' && m.replace && m.facts.length === 2); assert.ok(!mm.facts.some(f => f.text === 'Suka kopi'));
  // A comes back with stale list including Suka kopi -> must stay deleted
  A.send({ t: 'memory', op: 'set', facts: [{ text: 'Suka kopi', at: 1 }, { text: 'PIN rumah 1234', secret: true, at: 2 }, { text: 'Kucing nama Oyen', at: 3 }] });
  mm = await A.wait(m => m.t === 'memory' && m.replace); assert.ok(!mm.facts.some(f => f.text === 'Suka kopi'), 'resurrected!'); console.log('✓ padam di satu phone = padam di semua');

  // wake arbitration
  A.send({ t: 'wake', reqId: 'w1' }); B.send({ t: 'wake', reqId: 'w2' });
  const g1 = await A.wait(m => m.reqId === 'w1'), g2 = await B.wait(m => m.reqId === 'w2'); assert.ok(g1.ok !== g2.ok); console.log('✓ wake: hanya satu phone menjawab');

  // meeting without whisper bin
  A.send({ t: 'rec', op: 'start', id: 'm1', title: 'Ujian' });
  const pcm = Buffer.alloc(16000 * 2 * 3); A.send({ t: 'rec', op: 'chunk', id: 'm1', seq: 0, data: pcm.toString('base64') });
  await A.wait(m => m.t === 'alert' && /Whisper belum/.test(m.text));
  A.send({ t: 'rec', op: 'stop', id: 'm1' });
  await A.wait(m => m.t === 'transcript' && m.done); const files = fs.readdirSync(require(H + 'src/paths').docs('Mesyuarat')); assert.ok(files.some(f => f.endsWith('.wav')));
  console.log('✓ rakaman disimpan:', files);

  // muat naik rakaman offline dari phone (dengan pengakuan) + transkrip dari phone
  A.send({ t: 'rec', op: 'start', id: 'm2', title: 'Offline Meeting', upload: true, startedAt: Date.UTC(2026, 11, 4, 2, 0) });
  const five = Buffer.alloc(16000 * 2 * 5).toString('base64');
  A.send({ t: 'rec', op: 'chunk', id: 'm2', seq: 0, data: five }); let ack = await A.wait(m => m.t === 'recAck' && m.id === 'm2'); assert.strictEqual(ack.seq, 0);
  A.send({ t: 'rec', op: 'chunk', id: 'm2', seq: 2, data: five });                          // tertinggal: tiada pengakuan
  A.send({ t: 'rec', op: 'chunk', id: 'm2', seq: 1, data: five }); ack = await A.wait(m => m.t === 'recAck' && m.id === 'm2'); assert.strictEqual(ack.seq, 1);
  A.send({ t: 'rec', op: 'chunk', id: 'm2', seq: 1, data: five }); ack = await A.wait(m => m.t === 'recAck' && m.id === 'm2'); assert.strictEqual(ack.seq, 1);   // ulangan diakui
  A.send({ t: 'rec', op: 'stop', id: 'm2', segments: [{ start: 0, end: 4, time: '00:00:00', text: 'Assalamualaikum, mesyuarat bermula.' }, { start: 5, end: 9, time: '00:00:05', text: 'Item pertama bajet.' }] });
  const sv = await A.wait(m => m.t === 'recSaved' && m.id === 'm2', 6000);
  assert.ok(/Offline Meeting\.txt$/.test(sv.file)); const txt = fs.readFileSync(sv.file, 'utf8'); assert.ok(txt.includes('Item pertama bajet')); assert.ok(sv.file.includes('2026-12-04'));
  assert.strictEqual(fs.statSync(sv.file.replace(/\.txt$/, '.wav')).size, 44 + 16000 * 2 * 10);
  // mesyuarat lain, nama & minit sama -> fail baharu, bukan tindih; id sama dihantar semula -> fail sama
  for (const [mid, expect] of [['m4', ' (2)'], ['m2', '']]) {
    A.send({ t: 'rec', op: 'start', id: mid, title: 'Offline Meeting', upload: true, startedAt: Date.UTC(2026, 11, 4, 2, 0) });
    A.send({ t: 'rec', op: 'chunk', id: mid, seq: 0, data: five }); await A.wait(m => m.t === 'recAck' && m.id === mid);
    A.send({ t: 'rec', op: 'stop', id: mid, segments: [{ start: 0, end: 2, text: 'Ujian ' + mid }] });
    const r = await A.wait(m => m.t === 'recSaved' && m.id === mid, 6000);
    assert.strictEqual(r.file, sv.file.replace(/\.txt$/, expect + '.txt'), mid);
  }
  console.log('✓ muat naik offline: pengakuan, susunan, transkrip phone disimpan, recSaved ->', require('path').basename(sv.file));
  // buang rakaman separuh
  A.send({ t: 'rec', op: 'start', id: 'm3', title: 'Separuh' }); A.send({ t: 'rec', op: 'chunk', id: 'm3', seq: 0, data: five });
  await new Promise(r => setTimeout(r, 200)); assert.ok(hub.whisper.sessions.has('m3'));
  A.send({ t: 'rec', op: 'abort', id: 'm3' }); await new Promise(r => setTimeout(r, 200)); assert.ok(!hub.whisper.sessions.has('m3')); console.log('✓ rakaman separuh dibuang');

  // local API
  const api = require(H + 'src/localapi');
  let res = await api.post('say', { text: 'Hai dari Claude' }); const say = await A.wait(m => m.t === 'say'); assert.strictEqual(say.text, 'Hai dari Claude'); console.log('✓ API say ->', res);
  res = await api.post('remind', { text: 'Minum air', inMinutes: 5 }); const rem = await A.wait(m => m.t === 'remind'); assert.strictEqual(rem.inMinutes, 5); console.log('✓ API remind ->', res.device);
  res = await api.post('status'); assert.strictEqual(res.devices.length, 2); console.log('✓ API status');
  await assert.rejects(new Promise((resolve, reject) => { const req = require('http').request({ host: '127.0.0.1', port: cfg.apiPort, path: '/api/say', method: 'POST', headers: { 'x-lekir-token': 'x' } }, r => r.statusCode === 401 ? reject(new Error('401')) : resolve()); req.end('{}'); }), /401/); console.log('✓ API token salah ditolak');
  await assert.rejects(new Promise((resolve, reject) => { const req = require('http').request({ host: '127.0.0.1', port: cfg.apiPort, path: '/api/say', method: 'POST', headers: { 'x-lekir-token': cfg.localToken, origin: 'https://evil.example' } }, r => r.statusCode === 403 ? reject(new Error('403')) : resolve()); req.end('{}'); }), /403/); console.log('✓ API dari pelayar ditolak');

  // MCP server via SDK client
  const { Client } = require(H + 'node_modules/@modelcontextprotocol/sdk/dist/cjs/client/index.js');
  const { StdioClientTransport } = require(H + 'node_modules/@modelcontextprotocol/sdk/dist/cjs/client/stdio.js');
  const client = new Client({ name: 't', version: '1' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [H + 'mcp/lekir-mcp.js'], env: Object.assign({}, process.env) }));
  const tools = await client.listTools(); console.log('✓ MCP tools:', tools.tools.map(t => t.name).join(', '));
  const out = await client.callTool({ name: 'lekir_say', arguments: { text: 'Kod dah siap!', emotion: 'excited' } });
  const s2 = await A.wait(m => m.t === 'say' && m.text === 'Kod dah siap!'); console.log('✓ MCP lekir_say ->', out.content[0].text);
  const out2 = await client.callTool({ name: 'lekir_remind', arguments: { text: 'Semak PR', at: '15:30' } }); await A.wait(m => m.t === 'remind' && m.at === '15:30'); console.log('✓ MCP lekir_remind ->', out2.content[0].text);
  await client.close();

  // notify hook
  const { execFileSync } = require('child_process');
  execFileSync(process.execPath, [H + 'bin/lekir-notify.js'], { input: JSON.stringify({ hook_event_name: 'Stop', cwd: '/x/oceanwatch' }), env: process.env });
  const al = await A.wait(m => m.t === 'alert' && /oceanwatch/.test(m.text)); console.log('✓ hook Stop ->', al.text);
  execFileSync(process.execPath, [H + 'bin/lekir-notify.js'], { input: JSON.stringify({ hook_event_name: 'Stop', cwd: '/x/hubjob' }), env: Object.assign({}, process.env, { LEKIR_HUB_CHILD: '1' }) });
  await new Promise(r => setTimeout(r, 400)); assert.ok(!A.inbox.some(m => m.t === 'alert' && /hubjob/.test(m.text))); console.log('✓ hook diam untuk kerja hub sendiri');

  // focus distraction
  hub.focus.start(25); hub.onPcState({ fg: { proc: 'chrome', title: 'Funny cats - YouTube' }, idle: 99999, mic: 'muted' });
  const fd = await A.wait(m => m.t === 'focus' && m.op === 'distracted'); console.log('✓ fokus:', fd.app);
  const dk = await A.wait(m => m.t === 'deck'); assert.strictEqual(dk.deck.pages[0].buttons.find(b => b.id === 'mic').state, 'red'); console.log('✓ butang mic merah bila mic PC mute');

  // device reconnect replaces old connection
  const A2 = await connect('A'); await new Promise(r => setTimeout(r, 300)); assert.strictEqual(hub.clients.size, 2); console.log('✓ sambung semula menggantikan sambungan lama');
  hub.stop(); console.log('\nSEMUA UJIAN LULUS'); process.exit(0);
})().catch(e => { console.error('GAGAL', e); process.exit(1); });
