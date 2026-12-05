/* Lekir Hub · susunan stream deck asal. Boleh diubah dalam panel Hub › Deck.
   Jenis tindakan (action.type):
     pc     {cmd, arg}          kawalan PC (sama seperti pc_control)
     obs    {req, data}         permintaan OBS WebSocket v5 (contoh SetCurrentProgramScene)
     url    {url}               buka laman web
     app    {name}              buka app dari Start Menu
     text   {text}              taip teks di tetingkap aktif
     keys   {keys}              tekan kekunci (format SendKeys, contoh ^s = Ctrl+S)
     claude {prompt}            minta Claude Code buat sesuatu, jawapan dihantar ke Lekir
     multi  {steps:[action..]}  beberapa tindakan berturut-turut */
'use strict';

function defaultDeck() {
  return {
    pages: [
      { id: 'pc', name: 'PC', buttons: [
        { id: 'mic', label: 'Mute mic', icon: 'micoff', say: ['senyapkan mic', 'tutup mic'], action: { type: 'pc', cmd: 'mic_toggle' } },
        { id: 'voldown', label: 'Volume turun', icon: 'voldown', say: ['perlahankan', 'slow sikit'], action: { type: 'pc', cmd: 'volume_down' } },
        { id: 'volup', label: 'Volume naik', icon: 'volup', say: ['kuatkan', 'kuat sikit'], action: { type: 'pc', cmd: 'volume_up' } },
        { id: 'mute', label: 'Senyap', icon: 'mute', say: ['mute'], action: { type: 'pc', cmd: 'mute' } },
        { id: 'play', label: 'Main / jeda', icon: 'play', say: ['pause', 'sambung lagu'], action: { type: 'pc', cmd: 'play_pause' } },
        { id: 'prev', label: 'Lagu sebelum', icon: 'prev', action: { type: 'pc', cmd: 'prev' } },
        { id: 'next', label: 'Lagu seterusnya', icon: 'next', say: ['next lagu', 'tukar lagu'], action: { type: 'pc', cmd: 'next' } },
        { id: 'shot', label: 'Tangkap skrin', icon: 'screenshot', say: ['screenshot'], action: { type: 'pc', cmd: 'screenshot' } },
        { id: 'lock', label: 'Kunci PC', icon: 'lock', say: ['lock pc'], action: { type: 'pc', cmd: 'lock' } }
      ] },
      { id: 'obs', name: 'OBS', buttons: [
        { id: 'obs-rec', label: 'Mula / henti rakam', icon: 'record', say: ['mula rakam', 'henti rakam'], action: { type: 'obs', req: 'ToggleRecord' } },
        { id: 'obs-stream', label: 'Mula / henti live', icon: 'stream', say: ['mula live', 'henti live'], action: { type: 'obs', req: 'ToggleStream' } },
        { id: 'obs-s1', label: 'Scene 1', icon: 'scene', action: { type: 'obs', req: 'SetCurrentProgramScene', data: { sceneName: 'Scene' } } },
        { id: 'obs-s2', label: 'Scene 2', icon: 'scene', action: { type: 'obs', req: 'SetCurrentProgramScene', data: { sceneName: 'Scene 2' } } },
        { id: 'obs-mic', label: 'Mute mic OBS', icon: 'micoff', action: { type: 'obs', req: 'ToggleInputMute', data: { inputName: 'Mic/Aux' } } },
        { id: 'obs-pause', label: 'Jeda rakaman', icon: 'play', action: { type: 'obs', req: 'ToggleRecordPause' } }
      ] },
      { id: 'kerja', name: 'Kerja', buttons: [
        { id: 'vscode', label: 'VS Code', icon: 'code', say: ['buka vs code'], action: { type: 'app', name: 'Visual Studio Code' } },
        { id: 'github', label: 'GitHub', icon: 'globe', action: { type: 'url', url: 'https://github.com/azizdigital' } },
        { id: 'claude', label: 'Claude', icon: 'text', action: { type: 'url', url: 'https://claude.ai' } },
        { id: 'save', label: 'Simpan (Ctrl+S)', icon: 'folder', action: { type: 'keys', keys: '^s' } },
        { id: 'salam', label: 'Taip salam', icon: 'text', action: { type: 'text', text: 'Assalamualaikum, ' } },
        { id: 'docs', label: 'Folder Lekir', icon: 'folder', action: { type: 'pc', cmd: 'open_folder', arg: 'lekir' } }
      ] }
    ]
  };
}

/* versi untuk phone: tanpa butiran tindakan */
function forPhone(deck, state = {}) {
  return {
    pages: (deck.pages || []).map(p => ({
      id: p.id, name: p.name,
      buttons: (p.buttons || []).map(b => ({ id: b.id, label: b.label, icon: b.icon || 'more', say: b.say || [], state: state[b.id] || '' }))
    }))
  };
}

module.exports = { defaultDeck, forPhone };
