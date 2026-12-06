/* Lekir Hub · panel kawalan (tiada akses Node; semua melalui window.hub dari preload). */
'use strict';
const ICONS = {
  mic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  micoff: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16',
  camera: 'M3 7h4l2-3h6l2 3h4v12H3zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  voldown: 'M4 9h4l5-4v14l-5-4H4zM17 12h4', volup: 'M4 9h4l5-4v14l-5-4H4zM17 12h4M19 10v4', mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
  play: 'M6 5v14l8-7zM16 5v14M20 5v14', next: 'M5 5v14l9-7zM17 5v14', prev: 'M19 5v14l-9-7zM7 5v14',
  scene: 'M3 5h18v14H3zM3 9h18', record: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z', stream: 'M5 12a7 7 0 0 1 14 0M8 12a4 4 0 0 1 8 0M12 12h.01',
  screenshot: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 12h6', lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13 6l-2 12', globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  focus: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3', timer: 'M12 8v5l3 2M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
  translate: 'M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 4-3 7-6 8M13 20l4-9 4 9M14.5 17h5', transcript: 'M5 4h14v16H5zM8 8h8M8 12h8M8 16h5',
  folder: 'M3 6h6l2 2h10v11H3z', power: 'M12 3v8M6.5 6.5a8 8 0 1 0 11 0', app: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  text: 'M4 6h16M4 12h10M4 18h7', more: 'M5 12h.01M12 12h.01M19 12h.01'
};
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const call = (ch, ...a) => window.hub.call(ch, ...a);
let status = null, cfg = null, deck = null, deckPage = 0, selBtn = null, obsScenes = [];

function toast(t, err) { const el = $('toast'); el.textContent = t; el.className = 'toast' + (err ? ' err' : ''); el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3500); }
async function safe(fn, okMsg) { try { const r = await fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg); return r; } catch (e) { toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true); return null; } }
function ask(text, value = '') {
  return new Promise(resolve => {
    const d = $('dlg'); $('dlgText').textContent = text; $('dlgInput').value = value;
    d.onclose = () => resolve(d.returnValue === 'ok' ? $('dlgInput').value.trim() : null);
    d.returnValue = ''; d.showModal(); $('dlgInput').focus(); $('dlgInput').select();
  });
}
$('dlgInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('dlg').close('ok'); } });
function ago(t) { const s = Math.round((Date.now() - t) / 1000); return s < 60 ? `${s}s` : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.round(s / 3600)} jam`; }

/* ---------- navigasi ---------- */
function show(tab) {
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + tab));
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'pair') loadQr();
  if (tab === 'deck') loadDeck();
  if (tab === 'claude') { loadClaude(); loadSkills(); loadJobs(); }
  if (tab === 'meet') loadMeet();
  if (tab === 'memory') loadMemory();
  if (tab === 'settings') loadSettings();
  if (tab === 'log') loadLogs();
}
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); });
document.addEventListener('click', e => {
  const g = e.target.closest('[data-goto]'); if (g) { e.preventDefault(); show(g.dataset.goto); }
  const u = e.target.closest('[data-url]'); if (u) { e.preventDefault(); call('openUrl', u.dataset.url); }
});
window.hub.on('tab', t => show(t));

/* ---------- mata kecil di sudut ---------- */
(function eyes() {
  const c = $('eyes'); if (!c) return; const x = c.getContext('2d'); let blink = 0, t = 0;
  function draw() {
    t++; if (t % 220 === 0) blink = 8;
    x.clearRect(0, 0, 88, 44);
    const h = blink > 0 ? 3 : 18; if (blink > 0) blink--;
    x.fillStyle = '#33E6FF'; x.shadowColor = '#33E6FF'; x.shadowBlur = 10;
    const gx = Math.sin(t / 90) * 3;
    for (const cx of [26, 62]) { x.beginPath(); x.roundRect(cx - 9 + gx, 22 - h / 2, 18, h, 6); x.fill(); }
    requestAnimationFrame(draw);
  }
  draw();
})();

/* ---------- utama ---------- */
async function loadStatus() {
  status = await safe(() => call('status'));
  if (!status) return;
  $('verLabel').textContent = 'v' + status.version + ' · ' + status.name;
  const n = status.net;
  const netText = n.hotspotOn ? 'Hotspot PC aktif' : n.ssid ? (n.trusted ? `WiFi dipercayai: ${n.ssid}` : `WiFi tidak dipercayai: ${n.ssid}`) : 'Tiada WiFi';
  $('netBadge').textContent = netText; $('netBadge').className = 'badge ' + (n.hotspotOn || n.trusted ? 'ok' : 'warn');
  $('stNet').textContent = n.hotspotOn ? 'Hotspot' : n.trusted ? 'WiFi rumah' : n.ssid ? 'Disekat' : 'USB sahaja';
  $('stNetNote').textContent = n.trusted || n.hotspotOn ? 'Phone boleh bersambung' : 'Hanya hotspot PC / USB diterima';
  $('stClaude').textContent = status.claude.installed ? 'Sedia' : 'Belum';
  $('stClaudeNote').textContent = status.claude.installed ? status.claude.version : 'Pasang di tab Claude Code';
  renderClients(status.clients);
  const ck = [
    [status.pcSupported && status.pcReady, status.pcSupported ? (status.pcReady ? 'Kawalan PC sedia' : 'Kawalan PC sedang bermula…') : 'Kawalan PC hanya untuk Windows'],
    [n.hotspotOn || n.trusted, n.hotspotOn || n.trusted ? 'Rangkaian selamat untuk phone' : 'Hidupkan hotspot PC atau tanda WiFi rumah sebagai dipercayai'],
    [status.clients.length > 0, status.clients.length ? 'Phone Lekir bersambung' : 'Pair phone dengan QR'],
    [status.claude.installed, status.claude.installed ? 'Claude Code dijumpai' : 'Claude Code belum dipasang (pilihan)'],
    [status.whisper.bin && status.whisper.modelReady, status.whisper.bin && status.whisper.modelReady ? 'Whisper sedia untuk mesyuarat' : 'Whisper belum dipasang (pilihan)'],
    [status.secrets.geminiKey, status.secrets.geminiKey ? 'Kunci Gemini ada di hub' : 'Kunci Gemini di hub (pilihan)'],
    [status.email, status.email ? 'Gmail disediakan' : 'Gmail belum disediakan (pilihan)']
  ];
  $('checklist').innerHTML = ck.map(([ok, t]) => `<li class="${ok ? 'ok' : 'bad'}">${esc(t)}</li>`).join('');
}
function renderClients(list) {
  $('stDevices').textContent = list.length;
  $('stDevicesNote').textContent = list.length ? list.map(c => c.name).join(', ') : 'Belum ada phone';
  $('devList').innerHTML = list.length ? list.map(c => `<div class="item"><span class="dot"></span><div class="grow"><b>${esc(c.name)}</b><small>${esc(c.platform)} · ${esc(c.via)}${c.ip ? ' · ' + esc(c.ip) : ''} · <span>${ago(c.since)}</span></small></div>
    ${c.via === 'local' ? '' : `<button class="btn ghost small" data-kick="${esc(c.key)}">Putuskan</button><button class="btn ghost small danger" data-block="${esc(c.deviceId)}">Sekat</button>`}</div>`).join('')
    : '<p class="muted">Tiada phone bersambung. Pergi ke <a href="#" data-goto="pair">Pair phone</a>.</p>';
  renderBlocked();
}
/* peranti yang disekat: boleh dibuka semula di sini */
async function renderBlocked() {
  const c = await safe(() => call('config')); if (!c) return;
  const ids = c.blockedDevices || [];
  let box = $('blockedList');
  if (!box) { box = document.createElement('div'); box.id = 'blockedList'; box.className = 'list mt'; $('devList').after(box); box.addEventListener('click', async e => { const u = e.target.closest('[data-unblock]'); if (u) { await safe(() => call('unblock', u.dataset.unblock), 'Sekatan dibuka'); renderBlocked(); } }); }
  box.innerHTML = ids.length ? `<p class="small muted">Peranti disekat</p>` + ids.map(id => `<div class="item"><div class="grow"><b>${esc(((c.devices || {})[id] || {}).name || id)}</b></div><button class="btn ghost small" data-unblock="${esc(id)}">Buka sekatan</button></div>`).join('') : '';
}
$('devList').addEventListener('click', async e => {
  const k = e.target.closest('[data-kick]'); if (k) await safe(() => call('kick', k.dataset.kick));
  const b = e.target.closest('[data-block]'); if (b && confirm('Sekat peranti ini? Ia tidak boleh sambung lagi sehingga sekatan dibuka di bawah senarai ini.')) { await safe(() => call('block', b.dataset.block), 'Disekat'); renderBlocked(); }
});
window.hub.on('clients', list => { renderClients(list); if (status) status.clients = list; });
$('btnSay').onclick = () => { const t = $('sayText').value.trim(); if (t) safe(() => call('say', t), 'Dihantar'); };
$('sayText').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnSay').click(); });
document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => safe(() => call('command', b.dataset.cmd)));
document.querySelectorAll('[data-look]').forEach(b => b.onclick = () => safe(() => call('command', 'look', { look: b.dataset.look })));
$('btnFace').onclick = () => call('face');

/* ---------- pair ---------- */
async function loadQr() {
  const q = await safe(() => call('qr')); if (!q) return;
  $('qrImg').src = q.dataUrl;
  $('qrUrls').innerHTML = q.urls.map(u => `<li>${esc(u)}</li>`).join('');
  $('fp').textContent = q.fingerprint.match(/.{1,4}/g).join(' ');
  const p = $('pairNet');
  const net = q.urls.filter(u => !u.includes('//127.0.0.1:')), usb = q.urls.length > net.length;   // ikut jenis alamat, bukan bilangan
  if (!q.urls.length) { p.className = 'callout warn'; p.textContent = 'Tiada cara phone boleh bersambung sekarang. Hidupkan hotspot PC, tanda WiFi rumah atau benarkan kabel USB di Tetapan, kemudian muat semula QR.'; }
  else if (!net.length) { p.className = 'callout warn'; p.textContent = 'Tiada hotspot PC atau WiFi dipercayai sekarang. QR ini hanya untuk kabel USB. Hidupkan hotspot PC atau tanda WiFi rumah di Tetapan, kemudian muat semula QR.'; }
  else { p.className = 'callout'; p.textContent = q.trusted ? `WiFi "${q.ssid}" dipercayai. Phone dalam WiFi yang sama boleh bersambung.` : 'Phone boleh bersambung melalui hotspot PC ini.'; }
}
$('btnQrRefresh').onclick = loadQr;
$('btnRotate').onclick = async () => { if (confirm('Tukar token? Semua phone akan terputus dan perlu imbas QR baharu.')) { await safe(() => call('rotateToken'), 'Token ditukar'); loadQr(); } };

/* ---------- deck ---------- */
const PC_CMDS = { mic_toggle: 'Mic hidup/tutup', mic_mute: 'Tutup mic', mic_unmute: 'Buka mic', volume_up: 'Volume naik', volume_down: 'Volume turun', mute: 'Senyapkan PC', play_pause: 'Main / jeda', next: 'Lagu seterusnya', prev: 'Lagu sebelum', stop_media: 'Henti muzik', screenshot: 'Tangkap skrin', lock: 'Kunci PC', open_folder: 'Buka folder Lekir', shutdown: 'Tutup PC', restart: 'Restart PC', cancel_shutdown: 'Batal tutup PC' };
const OBS_REQ = { ToggleRecord: 'Mula/henti rakam', ToggleStream: 'Mula/henti live', ToggleRecordPause: 'Jeda rakaman', SetCurrentProgramScene: 'Tukar scene', ToggleInputMute: 'Mute input (mic)' };
const TYPES = { pc: 'Kawalan PC', obs: 'OBS', url: 'Buka laman web', app: 'Buka app', text: 'Taip teks', keys: 'Tekan kekunci', claude: 'Tanya Claude / AI' };
const svg = n => `<svg viewBox="0 0 24 24"><path d="${ICONS[n] || ICONS.more}"/></svg>`;

async function loadDeck() { deck = await safe(() => call('deck:get')); if (deck) { deckPage = Math.min(deckPage, deck.pages.length - 1); renderDeck(); } }
function renderDeck() {
  $('deckTabs').innerHTML = deck.pages.map((p, i) => `<button data-i="${i}" class="${i === deckPage ? 'on' : ''}">${esc(p.name)}</button>`).join('');
  const page = deck.pages[deckPage] || { buttons: [] };
  $('deckGrid').innerHTML = page.buttons.map((b, i) => `<button class="dbtn ${selBtn === b ? 'sel' : ''}" data-i="${i}">${svg(b.icon)}<span>${esc(b.label)}</span><small>${esc(TYPES[(b.action || {}).type] || 'tiada tindakan')}</small></button>`).join('') || '<p class="muted">Halaman kosong.</p>';
  renderEditor();
}
$('deckTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { deckPage = +b.dataset.i; selBtn = null; renderDeck(); } });
$('deckGrid').addEventListener('click', e => { const b = e.target.closest('.dbtn'); if (b) { selBtn = deck.pages[deckPage].buttons[+b.dataset.i]; renderDeck(); } });
$('btnBtnAdd').onclick = () => { const b = { id: 'b' + Math.random().toString(36).slice(2, 8), label: 'Butang baharu', icon: 'more', say: [], action: { type: 'pc', cmd: 'play_pause' } }; deck.pages[deckPage].buttons.push(b); selBtn = b; renderDeck(); };
$('btnPageAdd').onclick = async () => { const n = await ask('Nama halaman:', (window.panelI18n ? panelI18n.t('Halaman') : 'Halaman') + ' ' + (deck.pages.length + 1)); if (n) { deck.pages.push({ id: 'p' + Date.now().toString(36), name: n, buttons: [] }); deckPage = deck.pages.length - 1; renderDeck(); } };
$('btnPageRename').onclick = async () => { const p = deck.pages[deckPage]; const n = await ask('Nama halaman:', p.name); if (n) { p.name = n; renderDeck(); } };
$('btnPageDel').onclick = () => { if (deck.pages.length > 1 && confirm('Padam halaman ini?')) { deck.pages.splice(deckPage, 1); deckPage = 0; selBtn = null; renderDeck(); } };
$('btnDeckSave').onclick = () => safe(() => call('deck:save', deck), 'Deck disimpan dan dihantar ke phone');
$('btnDeckReset').onclick = async () => { if (confirm('Kembalikan deck asal? Perubahan awak akan hilang.')) { deck = await safe(() => call('deck:reset'), 'Deck asal dipulihkan'); selBtn = null; deckPage = 0; renderDeck(); } };

function renderEditor() {
  const ed = $('btnEditor');
  if (!selBtn) { ed.innerHTML = '<h2>Butang</h2><p class="muted">Pilih butang untuk diubah.</p>'; return; }
  const b = selBtn, a = b.action = b.action || { type: 'pc' };
  const opt = (obj, v) => Object.entries(obj).map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
  let fields = '';
  if (a.type === 'pc') fields = `<label class="field">Arahan<select data-f="cmd">${opt(PC_CMDS, a.cmd)}</select></label>`;
  if (a.type === 'obs') {
    fields = `<label class="field">Tindakan OBS<select data-f="req">${opt(OBS_REQ, a.req)}</select></label>`;
    if (a.req === 'SetCurrentProgramScene') fields += `<label class="field">Nama scene<input data-d="sceneName" list="sceneList" value="${esc((a.data || {}).sceneName || '')}"><datalist id="sceneList">${obsScenes.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label><button class="btn ghost small" id="btnScenes">Ambil senarai scene dari OBS</button>`;
    if (a.req === 'ToggleInputMute') fields += `<label class="field">Nama input<input data-d="inputName" value="${esc((a.data || {}).inputName || 'Mic/Aux')}"></label>`;
  }
  if (a.type === 'url') fields = `<label class="field">Alamat<input data-f="url" value="${esc(a.url || '')}" placeholder="https://…"></label>`;
  if (a.type === 'app') fields = `<label class="field">Nama app (seperti dalam Start Menu)<input data-f="name" value="${esc(a.name || '')}"></label>`;
  if (a.type === 'text') fields = `<label class="field">Teks<textarea data-f="text">${esc(a.text || '')}</textarea></label>`;
  if (a.type === 'keys') fields = `<label class="field">Kekunci (^ = Ctrl, % = Alt, + = Shift, {ENTER}, {F5})<input data-f="keys" value="${esc(a.keys || '')}"></label>`;
  if (a.type === 'claude') fields = `<label class="field">Arahan untuk Claude / AI (jawapan dibacakan Lekir)<textarea data-f="prompt">${esc(a.prompt || '')}</textarea></label>`;
  ed.innerHTML = `<h2>Butang</h2>
    <label class="field">Label<input data-b="label" value="${esc(b.label)}"></label>
    <label class="field">Ikon<select data-b="icon">${Object.keys(ICONS).map(k => `<option ${k === b.icon ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label class="field">Perkataan suara lain (pisahkan dengan koma)<input data-b="say" value="${esc((b.say || []).join(', '))}"></label>
    <label class="field">Jenis tindakan<select data-f="type">${opt(TYPES, a.type)}</select></label>
    ${fields}
    <div class="row gap mt"><button class="btn ghost" id="btnTest">Uji sekarang</button><button class="btn ghost danger" id="btnDel">Padam butang</button>
    <button class="btn ghost small" id="btnLeft">◀</button><button class="btn ghost small" id="btnRight">▶</button></div>
    <p class="small muted">Tekan "Simpan ke phone" selepas selesai.</p>`;
  keepShown(b);
}
$('btnEditor').addEventListener('input', e => {
  const el = e.target, b = selBtn; if (!b) return;
  if (el.dataset.b === 'say') b.say = el.value.split(',').map(s => s.trim()).filter(Boolean);
  else if (el.dataset.b) b[el.dataset.b] = el.value;
  /* tukar jenis: isi arahan lalai supaya pilihan yang dipapar dropdown memang disimpan */
  else if (el.dataset.f) { b.action[el.dataset.f] = el.value; if (el.dataset.f === 'type' || el.dataset.f === 'req') { if (el.dataset.f === 'type') b.action = el.value === 'pc' ? { type: 'pc', cmd: Object.keys(PC_CMDS)[0] } : el.value === 'obs' ? { type: 'obs', req: Object.keys(OBS_REQ)[0], data: {} } : { type: el.value }; else b.action.data = {}; renderDeck(); keepShown(b); return; } }
  else if (el.dataset.d) { b.action.data = b.action.data || {}; b.action.data[el.dataset.d] = el.value; }
  if (el.dataset.b === 'icon' || el.dataset.b === 'label') { const sel = document.activeElement === el; const pos = el.selectionStart; renderDeckGridOnly(); if (sel) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (x) {} } }
});
/* pilihan pertama yang dipaparkan oleh dropdown mesti disimpan juga (dulu kosong → butang gagal bila ditekan) */
function keepShown(b) {
  const ed = $('btnEditor'); if (!ed || !b || !b.action) return;
  ed.querySelectorAll('select[data-f]').forEach(s => { if (s.dataset.f !== 'type' && (b.action[s.dataset.f] == null || b.action[s.dataset.f] === '')) b.action[s.dataset.f] = s.value; });
  ed.querySelectorAll('select[data-d]').forEach(s => { b.action.data = b.action.data || {}; if (b.action.data[s.dataset.d] == null || b.action.data[s.dataset.d] === '') b.action.data[s.dataset.d] = s.value; });
}
function renderDeckGridOnly() { const page = deck.pages[deckPage]; $('deckGrid').innerHTML = page.buttons.map((b, i) => `<button class="dbtn ${selBtn === b ? 'sel' : ''}" data-i="${i}">${svg(b.icon)}<span>${esc(b.label)}</span><small>${esc(TYPES[(b.action || {}).type] || '')}</small></button>`).join(''); }
$('btnEditor').addEventListener('click', async e => {
  const id = e.target.id, list = deck.pages[deckPage].buttons, i = list.indexOf(selBtn);
  if (id === 'btnDel' && confirm('Padam butang ini?')) { list.splice(i, 1); selBtn = null; renderDeck(); }
  if (id === 'btnTest') { await safe(() => call('deck:save', deck)); await safe(() => call('deck:press', selBtn.id), r => String(r || 'OK')); }
  if (id === 'btnScenes') { obsScenes = await safe(() => call('obs:scenes')) || []; renderEditor(); if (obsScenes.length) toast(obsScenes.length + ' scene dijumpai'); }
  if (id === 'btnLeft' && i > 0) { list.splice(i - 1, 0, list.splice(i, 1)[0]); renderDeck(); }
  if (id === 'btnRight' && i < list.length - 1) { list.splice(i + 1, 0, list.splice(i, 1)[0]); renderDeck(); }
});

/* ---------- Claude ---------- */
async function loadClaude(force) {
  const s = await safe(() => call('claude:status'));
  $('claudeStatus').innerHTML = s && s.installed ? `<span class="dot" style="display:inline-block"></span> Claude Code ${esc(s.version)} <span class="small muted">(${esc(s.path || '')})</span>` : 'Claude Code belum dijumpai di PC ini.';
}
async function loadSkills() {
  if (!cfg) cfg = await safe(() => call('config'));
  $('skillsOn').checked = !cfg.claude || cfg.claude.skills !== false;
  const list = await safe(() => call('skills:list')) || [];
  const SRC = { 'claude.ai': 'akaun claude.ai', personal: 'peribadi', plugin: 'plugin' };
  $('skillList').innerHTML = list.length ? list.map(k => `<div class="item"><div class="grow"><b>${esc(k.name)}</b> <span class="small muted">· ${esc(SRC[k.source] || k.source)}</span><small>${esc(String(k.description || '').slice(0, 180))}</small></div></div>`).join('')
    : '<p class="muted small">Tiada skill dijumpai lagi. Skill akaun claude.ai akan muncul selepas Claude Code log masuk dengan akaun awak dan dibuka sekali.</p>';
}
$('skillsOn').onchange = async () => { cfg.claude = Object.assign({}, cfg.claude, { skills: $('skillsOn').checked }); await safe(() => call('setConfig', { claude: cfg.claude }), $('skillsOn').checked ? 'Lekir boleh guna skill' : 'Skill dimatikan untuk Lekir'); };
$('btnClaudeRecheck').onclick = () => { loadClaude(true); loadSkills(); };
$('btnClaudeSetup').onclick = async () => { const r = await safe(() => call('claude:setup')); if (r) { $('claudeA').textContent = r.lines.join('\n'); toast(r.ok ? 'Claude Code disambungkan dengan Lekir' : 'Ada langkah yang gagal, lihat di bawah', !r.ok); } };
$('btnClaudeAsk').onclick = async () => {
  const q = $('claudeQ').value.trim(); if (!q) return;
  $('claudeA').textContent = 'Claude sedang berfikir…'; $('btnClaudeAsk').disabled = true;
  const r = await safe(() => call('claude:ask', q)); $('btnClaudeAsk').disabled = false;
  $('claudeA').textContent = r || '(gagal)';
};
async function loadJobs() {
  const list = await safe(() => call('jobs:list')) || [];
  $('jobList').innerHTML = list.length ? list.map(j => `<div class="item"><label class="check" style="margin:0"><input type="checkbox" data-jt="${esc(j.id)}" ${j.enabled ? 'checked' : ''}></label><div class="grow"><b>${esc(j.label)}</b><small>${esc(j.prompt)}</small>${j.lastResult ? `<small>Terakhir: ${esc(j.lastResult.slice(0, 140))}</small>` : ''}</div>
    <button class="btn ghost small" data-jr="${esc(j.id)}">Jalankan</button><button class="btn ghost small danger" data-jd="${esc(j.id)}">Padam</button></div>`).join('') : '<p class="muted small">Tiada kerja berjadual. Boleh juga minta dari phone: "Lekir, setiap pagi hari bekerja pukul 8 ringkaskan berita teknologi".</p>';
}
$('btnJobAdd').onclick = async () => { const w = $('jobWhen').value.trim(), p = $('jobPrompt').value.trim(); if (await safe(() => call('jobs:add', w, p), 'Ditambah')) { $('jobPrompt').value = ''; loadJobs(); } };
$('jobList').addEventListener('click', async e => {
  const r = e.target.closest('[data-jr]'); if (r) { await safe(() => call('jobs:run', r.dataset.jr), 'Sedang dijalankan…'); }
  const d = e.target.closest('[data-jd]'); if (d && confirm('Padam kerja ini?')) { await safe(() => call('jobs:remove', d.dataset.jd)); loadJobs(); }
});
$('jobList').addEventListener('change', e => { const t = e.target.closest('[data-jt]'); if (t) safe(() => call('jobs:toggle', t.dataset.jt, t.checked)); });
window.hub.on('jobs', loadJobs);

/* ---------- mesyuarat ---------- */
async function loadMeet() {
  if (!cfg) cfg = await safe(() => call('config'));
  const s = await safe(() => call('whisper:status')); if (!s) return;
  $('whisperModel').innerHTML = Object.entries(s.models).map(([k, t]) => `<option value="${esc(k)}" ${k === cfg.whisper.model ? 'selected' : ''}>${esc(k)} · ${esc(t)}</option>`).join('');
  $('whisperLang').value = cfg.whisper.lang || 'auto';
  $('whisperAuto').checked = !!cfg.whisper.autoSummary;
  $('whisperStatus').innerHTML = `${s.bin ? '✓ whisper.cpp ada' : '○ whisper.cpp belum dipasang'} · ${s.modelReady ? '✓ model ' + esc(s.model) + ' ada' : '○ model ' + esc(s.model) + ' belum dimuat turun'}${s.active.length ? `<br>Sedang merakam: ${s.active.map(a => esc(a.title) + ' (' + Math.round(a.sec / 60) + ' min)').join(', ')}` : ''}`;
  const list = await safe(() => call('whisper:list')) || [];
  $('meetList').innerHTML = list.length ? list.map(m => `<div class="item"><div class="grow"><b>${esc(m.name)}</b><small>${m.txt ? 'transkrip ✓' : 'belum ditranskrip'}${m.md ? ' · minit ✓' : ''}</small></div>
    ${m.txt ? `<button class="btn ghost small" data-open="${esc(m.txt)}">Buka</button>` : ''}
    ${m.md ? `<button class="btn ghost small" data-open="${esc(m.md)}">Minit</button>` : ''}
    ${!m.txt && m.wav ? `<button class="btn ghost small" data-tr="${esc(m.wav)}">Transkrip</button>` : ''}
    ${m.txt && !m.md ? `<button class="btn ghost small" data-sum="${esc(m.txt)}">Buat minit</button>` : ''}</div>`).join('') : '<p class="muted">Belum ada rakaman. Di phone: "Lekir, mula rakam mesyuarat".</p>';
}
async function saveWhisper() { cfg.whisper.model = $('whisperModel').value; cfg.whisper.lang = $('whisperLang').value; cfg.whisper.autoSummary = $('whisperAuto').checked; await safe(() => call('setConfig', { whisper: cfg.whisper })); loadMeet(); }
$('whisperModel').onchange = saveWhisper; $('whisperLang').onchange = saveWhisper; $('whisperAuto').onchange = saveWhisper;
$('btnWhisperInstall').onclick = async () => { $('btnWhisperInstall').disabled = true; await safe(() => call('whisper:install'), 'Whisper sedia'); $('btnWhisperInstall').disabled = false; loadMeet(); };
$('btnMeetFolder').onclick = () => call('open', 'meetings');
$('meetList').addEventListener('click', async e => {
  const o = e.target.closest('[data-open]'); if (o) call('open', o.dataset.open);
  const t = e.target.closest('[data-tr]'); if (t) { t.disabled = true; await safe(() => call('whisper:transcribe', t.dataset.tr), 'Transkrip siap'); loadMeet(); }
  const s = e.target.closest('[data-sum]'); if (s) { s.disabled = true; s.textContent = 'Sedang menulis…'; await safe(() => call('whisper:summarise', s.dataset.sum), 'Minit siap'); loadMeet(); }
});
window.hub.on('progress', (what, text) => { if (what === 'whisper') $('whisperProgress').textContent = text; });
window.hub.on('whisper', () => { if ($('tab-meet').classList.contains('on')) loadMeet(); });

/* ---------- ingatan ---------- */
async function loadMemory() {
  const list = await safe(() => call('memory:get')) || [];
  $('memList').innerHTML = list.length ? list.map(f => `<div class="item"><div class="grow">${f.secret ? '🔒 ' : ''}${esc(f.text)}<small>${new Date(f.at || 0).toLocaleString('ms-MY')}</small></div><button class="btn ghost small danger" data-forget="${esc(f.text)}">Lupakan</button></div>`).join('') : '<p class="muted">Belum ada. Di phone: "Lekir, ingat yang saya suka kopi tanpa gula".</p>';
}
$('memList').addEventListener('click', async e => { const f = e.target.closest('[data-forget]'); if (f && confirm('Lupakan fakta ini di semua phone?')) { await safe(() => call('memory:remove', f.dataset.forget)); loadMemory(); } });
window.hub.on('memory', () => { if ($('tab-memory').classList.contains('on')) loadMemory(); });

/* ---------- tetapan ---------- */
const PERMS = { media: 'Muzik (main/jeda/lagu)', volume: 'Volume', mic: 'Mic PC', lock: 'Kunci PC', screenshot: 'Tangkap skrin', open_app: 'Buka app', open_url: 'Buka laman web', type_text: 'Taip teks', keys: 'Tekan kekunci', shutdown: 'Tutup PC', restart: 'Restart PC', email: 'Hantar emel', dev: 'Ubah app GitHub', obs: 'OBS', claude: 'Claude Code' };
async function loadSettings() {
  cfg = await safe(() => call('config')); if (!cfg) return;
  if (!status) await loadStatus();
  renderWifi();
  $('allowHotspot').checked = cfg.allowHotspot; $('allowUsb').checked = cfg.allowUsb; $('shareKeys').checked = cfg.shareKeys;
  $('permList').innerHTML = Object.entries(PERMS).map(([k, t]) => `<span>${esc(t)}</span><select data-perm="${k}"><option value="allow">Benarkan</option><option value="pc">Tanya di PC</option><option value="off">Tutup</option></select>`).join('');
  document.querySelectorAll('[data-perm]').forEach(s => { s.value = cfg.permissions[s.dataset.perm] || 'off'; });
  $('gmailUser').value = cfg.gmailUser || ''; $('obsUrl').value = cfg.obsUrl || '';
  $('hubName').value = cfg.name || ''; $('sharedName').value = (cfg.shared || {}).userName || '';
  $('distract').value = (cfg.focus.distract || []).map(s => s.trim()).join(', ');
  $('hubLang').value = cfg.uiLang === 'en' ? 'en' : 'ms';
  $('startFace').checked = !!cfg.startFace; $('autoStart').checked = !!status.autoStart;
  for (const k of ['geminiKey', 'groqKey', 'gmailPass', 'obsPass']) { const el = $('sec-' + k); el.value = ''; el.placeholder = status.secrets[k] ? '•••••••• (sudah disimpan; isi untuk tukar)' : el.placeholder.replace(/^•.*$/, ''); }
}
function renderWifi() {
  $('wifiList').innerHTML = (cfg.trustedWifi || []).map((w, i) => `<span class="chip">${esc(w)}<button data-w="${i}" title="Buang">×</button></span>`).join('') || '<span class="muted small">Tiada WiFi dipercayai.</span>';
}
$('wifiList').addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (b) { cfg.trustedWifi.splice(+b.dataset.w, 1); renderWifi(); } });
$('btnWifiAdd').onclick = () => { const v = $('wifiNew').value.trim(); if (v && !cfg.trustedWifi.includes(v)) { cfg.trustedWifi.push(v); $('wifiNew').value = ''; renderWifi(); } };
$('btnWifiCurrent').onclick = () => { const s = status && status.net.ssid; if (!s) return toast('PC tidak bersambung ke WiFi', true); if (!confirm(`Percayai WiFi "${s}"? Jangan lakukan ini untuk WiFi kafe atau awam.`)) return; if (!cfg.trustedWifi.includes(s)) cfg.trustedWifi.push(s); renderWifi(); };
$('btnSaveSettings').onclick = async () => {
  const perms = {}; document.querySelectorAll('[data-perm]').forEach(s => { perms[s.dataset.perm] = s.value; });
  const patch = {
    trustedWifi: cfg.trustedWifi, allowHotspot: $('allowHotspot').checked, allowUsb: $('allowUsb').checked, shareKeys: $('shareKeys').checked,
    permissions: perms, gmailUser: $('gmailUser').value.trim(), obsUrl: $('obsUrl').value.trim() || 'ws://127.0.0.1:4455',
    name: $('hubName').value.trim() || cfg.name, shared: Object.assign({}, cfg.shared, { userName: $('sharedName').value.trim() }),
    focus: Object.assign({}, cfg.focus, { distract: $('distract').value.split(',').map(s => s.trim()).filter(Boolean) }), startFace: $('startFace').checked
  };
  for (const k of ['geminiKey', 'groqKey', 'gmailPass', 'obsPass']) { const v = $('sec-' + k).value.trim(); if (v) await safe(() => call('setSecret', k, v)); }
  await safe(() => call('autoStart', $('autoStart').checked));
  if (await safe(() => call('setConfig', patch), 'Tetapan disimpan')) { await loadStatus(); loadSettings(); }
};
$('btnEmailTest').onclick = async () => { const v = $('sec-gmailPass').value.trim(); if (v) await safe(() => call('setSecret', 'gmailPass', v)); await safe(() => call('setConfig', { gmailUser: $('gmailUser').value.trim() })); await safe(() => call('email:test'), r => r); };
$('btnOpenData').onclick = () => call('open', 'data');

/* ---------- log ---------- */
function logLine(e) { return `<div class="${esc(e.level)}"><time>${new Date(e.at).toLocaleTimeString('ms-MY')}</time>${esc(e.text)}</div>`; }
async function loadLogs() { const l = await safe(() => call('logs')) || []; $('logList').innerHTML = l.map(logLine).join(''); $('logList').scrollTop = 1e9; }
window.hub.on('log', e => { const el = $('logList'); el.insertAdjacentHTML('beforeend', logLine(e)); while (el.children.length > 400) el.firstChild.remove(); el.scrollTop = 1e9; });
window.hub.on('busy', b => { if (b.what === 'dev') toast(b.on ? `Claude Code sedang ubah ${b.repo}…` : `Claude Code selesai dengan ${b.repo}`); });

/* ---------- bahasa panel ---------- */
async function setLang(l, save) {
  window.panelI18n.set(l);
  $('langMs').classList.toggle('on', l !== 'en'); $('langEn').classList.toggle('on', l === 'en');
  if ($('hubLang')) $('hubLang').value = l === 'en' ? 'en' : 'ms';
  if (save) { if (cfg) cfg.uiLang = l; await safe(() => call('setConfig', { uiLang: l })); }
}
$('langMs').onclick = () => setLang('ms', true);
$('langEn').onclick = () => setLang('en', true);
$('hubLang').onchange = () => setLang($('hubLang').value, true);
call('config').then(c => { cfg = cfg || c; setLang((c && c.uiLang) || 'ms', false); }).catch(() => {});

loadStatus();
setInterval(loadStatus, 15000);
if (location.hash.length > 1) show(location.hash.slice(1));
