/* Lekir Hub · bahasa panel: BM (asal) atau English. Teks ditulis dalam BM; kamus ini menterjemah DOM bila English dipilih. */
'use strict';
(function () {
  const D = {
    'Utama': 'Home', 'Pair phone': 'Pair phone', 'Stream deck': 'Stream deck', 'Mesyuarat': 'Meetings', 'Ingatan': 'Memory', 'Tetapan': 'Settings', 'Log': 'Log',
    'Muka Lekir di PC': 'Lekir face on PC', 'Selamat datang': 'Welcome', 'Peranti bersambung': 'Connected devices', 'Belum ada phone': 'No phone yet', 'Rangkaian': 'Network', 'Peranti': 'Devices',
    'Tiada phone bersambung. Pergi ke': 'No phone connected. Go to', 'Cakap melalui Lekir': 'Speak through Lekir', 'Taip sesuatu dan phone Lekir akan menyebutnya.': 'Type something and the Lekir phone will say it.',
    'Contoh: Dah masuk waktu rehat!': 'Example: Break time!', 'Sebut': 'Say it', 'Panggil Lekir': 'Call Lekir', 'Senyap': 'Quiet', 'Semakan': 'Checklist',
    'Pair phone dengan QR': 'Pair a phone with QR', 'Phone: Lekir › Settings › Hub PC ›': 'Phone: Lekir › Settings › PC Hub ›', 'Pair dengan PC (imbas QR)': 'Pair with PC (scan QR)',
    'Muat semula QR': 'Refresh QR', 'Tukar token (putuskan semua)': 'Change token (disconnect all)', 'Cara sambung': 'How to connect', 'Hotspot PC': 'PC hotspot',
    '(paling selamat di kafe): Windows Settings › Network › Mobile hotspot › On. Sambungkan phone ke hotspot itu.': '(safest at a cafe): Windows Settings › Network › Mobile hotspot › On. Connect the phone to that hotspot.',
    'WiFi rumah': 'Home WiFi', ': tanda WiFi itu sebagai dipercayai di bawah, kemudian phone dan PC guna WiFi yang sama.': ': mark that WiFi as trusted below, then use the same WiFi on the phone and PC.',
    'Kabel USB': 'USB cable', ': hidupkan USB debugging di phone, kemudian jalankan': ': enable USB debugging on the phone, then run', 'Alamat dalam QR': 'Addresses in the QR', 'Cap jari sijil:': 'Certificate fingerprint:',
    'Butang ini muncul di phone (leret ke kiri dari muka Lekir) dan boleh dipanggil dengan suara: "Lekir,': 'These buttons appear on the phone (swipe left from Lekir\'s face) and work by voice: "Lekir,',
    'nama butang': 'button name', '+ Halaman': '+ Page', 'Namakan': 'Rename', 'Padam': 'Delete', '+ Butang': '+ Button', 'Set asal': 'Reset', 'Simpan ke phone': 'Save to phones', 'Butang': 'Button',
    'Pilih butang untuk diubah.': 'Choose a button to edit.', 'Status': 'Status', 'Menyemak…': 'Checking…', 'Pasang Claude Code: buka PowerShell dan taip': 'Install Claude Code: open PowerShell and type',
    'Buka PowerShell baharu, taip': 'Open a new PowerShell, type', 'sekali dan log masuk dengan akaun Claude Pro awak.': 'once and sign in with your Claude Pro account.',
    'Tekan butang di bawah supaya Claude Code boleh bercakap dengan Lekir (MCP) dan beritahu Lekir bila kerja siap.': 'Press the button below so Claude Code can talk to Lekir (MCP) and tell Lekir when work is done.',
    'Sambungkan Claude Code dengan Lekir': 'Connect Claude Code to Lekir', 'Semak semula': 'Check again', 'Pelan Claude Pro untuk kegunaan peribadi awak sahaja. Jangan kongsi hub ini dengan orang lain.': 'The Claude Pro plan is for your personal use only. Do not share this hub with others.',
    'Skill Claude': 'Claude skills', 'Benarkan Lekir guna skill Claude awak': 'Let Lekir use your Claude skills', 'Termasuk skill akaun claude.ai yang disalin oleh Claude Code ke PC ini, skill dalam ~/.claude/skills, dan skill dari plugin Claude Code.': 'Includes claude.ai account skills synced by Claude Code to this PC, skills in ~/.claude/skills, and skills from Claude Code plugins.',
    'Cuba tanya': 'Try a question', 'Contoh: terangkan apa itu MCP dalam 3 ayat': 'Example: explain MCP in 3 sentences', 'Tanya': 'Ask', 'Kerja berjadual': 'Scheduled jobs',
    'Lekir akan buat dan bacakan hasilnya. Contoh masa:': 'Lekir runs it and reads you the result. Time examples:', 'Bila': 'When', 'Apa yang perlu dibuat': 'What to do', 'Tambah': 'Add', 'App GitHub awak': 'Your GitHub apps',
    'Cakap di phone: "Lekir, ubah app Dashboard Cuaca, tambah butang refresh". Claude Code ubah di PC, Lekir tunjuk ringkasan, dan hanya push bila awak kata Ya. Perlu Git di PC yang sudah log masuk GitHub.': 'Say on the phone: "Lekir, modify the Dashboard Cuaca app, add a refresh button". Claude Code edits it on the PC, Lekir shows a summary, and it is pushed only when you say yes. Needs Git on the PC signed in to GitHub.',
    'Mesyuarat (transkrip offline)': 'Meetings (offline transcripts)', 'Model': 'Model', 'Bahasa': 'Language', 'Auto (BM + English bercampur)': 'Auto (mixed Malay + English)', 'Bahasa Melayu': 'Malay', 'Arab': 'Arabic',
    'Buat minit mesyuarat secara automatik bila tamat': 'Write meeting minutes automatically when done', 'Pasang / muat turun model': 'Install / download model', 'Buka folder': 'Open folder',
    'Audio dan transkrip disimpan di PC sahaja (Documents\\Lekir\\Mesyuarat). Pastikan semua peserta tahu mesyuarat dirakam.': 'Audio and transcripts stay on this PC (Documents\\Lekir\\Mesyuarat). Make sure everyone knows the meeting is recorded.',
    'Rakaman': 'Recordings', 'Ingatan Lekir': 'Lekir\'s memory', 'Dikongsi antara semua phone yang dipair. Fakta bertanda 🔒 rahsia: tidak pernah dihantar ke mana-mana AI.': 'Shared between all paired phones. Facts marked 🔒 are secret and never sent to any AI.',
    'Rangkaian dipercayai': 'Trusted networks', 'Hub hanya terima phone melalui hotspot PC, kabel USB, atau WiFi dalam senarai ini. Di kafe, jangan tambah WiFi kafe.': 'The hub only accepts phones over the PC hotspot, USB cable, or WiFi in this list. At a cafe, do not add the cafe WiFi.',
    'Nama WiFi (SSID)': 'WiFi name (SSID)', 'Tambah WiFi semasa': 'Add current WiFi', 'Benarkan hotspot PC (192.168.137.x)': 'Allow PC hotspot (192.168.137.x)', 'Benarkan kabel USB (adb reverse)': 'Allow USB cable (adb reverse)',
    'Kebenaran kawalan PC': 'PC control permissions', 'Benarkan = phone sahaja sudah cukup · Tanya di PC = keluar tetingkap di PC juga · Tutup = tidak dibenarkan.': 'Allow = the phone is enough · Ask on PC = also confirm on the PC screen · Off = not allowed.',
    'Kunci AI (disimpan disulitkan di PC ini)': 'AI keys (stored encrypted on this PC)', 'Kunci Gemini': 'Gemini key', 'tidak berubah jika kosong': 'unchanged if empty', 'Kunci Groq': 'Groq key',
    'Beri kunci ini kepada phone yang belum ada kunci': 'Give these keys to phones that have none', 'Gmail (hantar emel melalui Lekir)': 'Gmail (send email through Lekir)', 'Alamat Gmail': 'Gmail address',
    'Kata laluan app Google': 'Google app password', '16 huruf dari myaccount.google.com/apppasswords': '16 letters from myaccount.google.com/apppasswords', 'Uji Gmail': 'Test Gmail',
    'Alamat WebSocket': 'WebSocket address', 'Kata laluan OBS': 'OBS password', 'Umum': 'General', 'Nama hub': 'Hub name', 'Nama awak (untuk phone baharu)': 'Your name (for new phones)',
    'Perkataan gangguan untuk mod fokus': 'Distraction words for focus mode', 'Buka muka Lekir bila hub bermula': 'Open Lekir\'s face when the hub starts', 'Mulakan Lekir Hub bila Windows dihidupkan': 'Start Lekir Hub with Windows',
    'Simpan': 'Save', 'Folder data hub': 'Hub data folder', 'Batal': 'Cancel', 'Bahasa panel': 'Panel language',
    'Hotspot PC aktif': 'PC hotspot on', 'Tiada WiFi': 'No WiFi', 'Hotspot': 'Hotspot', 'Disekat': 'Blocked', 'USB sahaja': 'USB only', 'Phone boleh bersambung': 'Phones can connect', 'Hanya hotspot PC / USB diterima': 'Only PC hotspot / USB accepted',
    'Sedia': 'Ready', 'Belum': 'Not yet', 'Pasang di tab Claude Code': 'Install in the Claude Code tab', 'Kawalan PC sedia': 'PC control ready', 'Kawalan PC sedang bermula…': 'PC control starting…', 'Kawalan PC hanya untuk Windows': 'PC control is Windows only',
    'Rangkaian selamat untuk phone': 'Network is safe for phones', 'Hidupkan hotspot PC atau tanda WiFi rumah sebagai dipercayai': 'Turn on the PC hotspot or mark your home WiFi as trusted', 'Phone Lekir bersambung': 'Lekir phone connected',
    'Claude Code dijumpai': 'Claude Code found', 'Claude Code belum dipasang (pilihan)': 'Claude Code not installed (optional)', 'Whisper sedia untuk mesyuarat': 'Whisper ready for meetings', 'Whisper belum dipasang (pilihan)': 'Whisper not installed (optional)',
    'Kunci Gemini ada di hub': 'Gemini key on the hub', 'Kunci Gemini di hub (pilihan)': 'Gemini key on the hub (optional)', 'Gmail disediakan': 'Gmail set up', 'Gmail belum disediakan (pilihan)': 'Gmail not set up (optional)',
    'Putuskan': 'Disconnect', 'Sekat': 'Block', 'Sekat peranti ini? Ia tidak boleh sambung lagi sehingga dibuka di tetapan.': 'Block this device? It cannot connect again until unblocked in settings.', 'Dihantar': 'Sent',
    'Tiada hotspot PC atau WiFi dipercayai sekarang. QR ini hanya untuk kabel USB. Hidupkan hotspot PC atau tanda WiFi rumah di Tetapan, kemudian muat semula QR.': 'No PC hotspot or trusted WiFi right now. This QR only works over USB. Turn on the PC hotspot or mark your home WiFi in Settings, then refresh the QR.',
    'Phone boleh bersambung melalui hotspot PC ini.': 'Phones can connect through this PC hotspot.', 'Tukar token? Semua phone akan terputus dan perlu imbas QR baharu.': 'Change the token? All phones will disconnect and must scan the new QR.', 'Token ditukar': 'Token changed',
    'Mic hidup/tutup': 'Mic on/off', 'Tutup mic': 'Mute mic', 'Buka mic': 'Unmute mic', 'Volume naik': 'Volume up', 'Volume turun': 'Volume down', 'Main / jeda': 'Play / pause', 'Lagu seterusnya': 'Next song', 'Lagu sebelum': 'Previous song',
    'Henti muzik': 'Stop music', 'Tangkap skrin': 'Screenshot', 'Kunci PC': 'Lock PC', 'Buka folder Lekir': 'Open Lekir folder', 'Tutup PC': 'Shut down PC', 'Restart PC': 'Restart PC', 'Batal tutup PC': 'Cancel shutdown',
    'Mula/henti rakam': 'Start/stop recording', 'Mula/henti live': 'Start/stop stream', 'Jeda rakaman': 'Pause recording', 'Tukar scene': 'Switch scene', 'Mute input (mic)': 'Mute input (mic)',
    'Kawalan PC': 'PC control', 'Buka laman web': 'Open website', 'Buka app': 'Open app', 'Taip teks': 'Type text', 'Tekan kekunci': 'Press keys', 'Tanya Claude / AI': 'Ask Claude / AI', 'tiada tindakan': 'no action',
    'Halaman kosong.': 'Empty page.', 'Butang baharu': 'New button', 'Nama halaman:': 'Page name:', 'Padam halaman ini?': 'Delete this page?', 'Deck disimpan dan dihantar ke phone': 'Deck saved and sent to phones',
    'Kembalikan deck asal? Perubahan awak akan hilang.': 'Restore the default deck? Your changes will be lost.', 'Deck asal dipulihkan': 'Default deck restored', 'Arahan': 'Command', 'Tindakan OBS': 'OBS action', 'Nama scene': 'Scene name',
    'Ambil senarai scene dari OBS': 'Get scenes from OBS', 'Nama input': 'Input name', 'Alamat': 'Address', 'Nama app (seperti dalam Start Menu)': 'App name (as in the Start Menu)', 'Teks': 'Text',
    'Kekunci (^ = Ctrl, % = Alt, + = Shift, {ENTER}, {F5})': 'Keys (^ = Ctrl, % = Alt, + = Shift, {ENTER}, {F5})', 'Arahan untuk Claude / AI (jawapan dibacakan Lekir)': 'Instruction for Claude / AI (Lekir reads the answer)',
    'Label': 'Label', 'Ikon': 'Icon', 'Perkataan suara lain (pisahkan dengan koma)': 'Other voice phrases (comma separated)', 'Jenis tindakan': 'Action type', 'Uji sekarang': 'Test now', 'Padam butang': 'Delete button',
    'Tekan "Simpan ke phone" selepas selesai.': 'Press "Save to phones" when done.', 'Padam butang ini?': 'Delete this button?', 'Claude Code belum dijumpai di PC ini.': 'Claude Code was not found on this PC.',
    'akaun claude.ai': 'claude.ai account', 'peribadi': 'personal', 'Tiada skill dijumpai lagi. Skill akaun claude.ai akan muncul selepas Claude Code log masuk dengan akaun awak dan dibuka sekali.': 'No skills found yet. claude.ai account skills appear after Claude Code signs in with your account and is opened once.',
    'Lekir boleh guna skill': 'Lekir can use skills', 'Skill dimatikan untuk Lekir': 'Skills turned off for Lekir', 'Claude Code disambungkan dengan Lekir': 'Claude Code connected to Lekir', 'Ada langkah yang gagal, lihat di bawah': 'Some steps failed, see below',
    'Claude sedang berfikir…': 'Claude is thinking…', '(gagal)': '(failed)', 'Jalankan': 'Run', 'Tiada kerja berjadual. Boleh juga minta dari phone: "Lekir, setiap pagi hari bekerja pukul 8 ringkaskan berita teknologi".': 'No scheduled jobs. You can also ask from the phone: "Lekir, every weekday at 8 am summarise tech news".',
    'Ditambah': 'Added', 'Sedang dijalankan…': 'Running…', 'Padam kerja ini?': 'Delete this job?', 'Belum ada rakaman. Di phone: "Lekir, mula rakam mesyuarat".': 'No recordings yet. On the phone: "Lekir, start recording the meeting".',
    'Whisper sedia': 'Whisper ready', 'Transkrip siap': 'Transcript ready', 'Sedang menulis…': 'Writing…', 'Minit siap': 'Minutes ready', 'Buka': 'Open', 'Minit': 'Minutes', 'Transkrip': 'Transcribe', 'Buat minit': 'Write minutes',
    'transkrip ✓': 'transcript ✓', 'belum ditranskrip': 'not transcribed', '· minit ✓': '· minutes ✓', 'Lupakan': 'Forget', 'Belum ada. Di phone: "Lekir, ingat yang saya suka kopi tanpa gula".': 'Nothing yet. On the phone: "Lekir, remember that I like coffee without sugar".',
    'Lupakan fakta ini di semua phone?': 'Forget this fact on all phones?', 'Muzik (main/jeda/lagu)': 'Music (play/pause/songs)', 'Volume': 'Volume', 'Mic PC': 'PC mic', 
    'Hantar emel': 'Send email', 'Ubah app GitHub': 'Modify GitHub apps', 'Benarkan': 'Allow', 'Tanya di PC': 'Ask on PC', 'Tutup': 'Off', '•••••••• (sudah disimpan; isi untuk tukar)': '•••••••• (saved; type to replace)',
    'Tiada WiFi dipercayai.': 'No trusted WiFi.', 'PC tidak bersambung ke WiFi': 'The PC is not on WiFi', 'Tetapan disimpan': 'Settings saved', 'Buang': 'Remove',
    'Gmail OK': 'Gmail OK', 'Peranti disekat': 'Blocked devices', 'Buka sekatan': 'Unblock', 'Sekatan dibuka': 'Unblocked', 'Sekat peranti ini? Ia tidak boleh sambung lagi sehingga sekatan dibuka di bawah senarai ini.': 'Block this device? It cannot connect again until it is unblocked below this list.', 'Tiada cara phone boleh bersambung sekarang. Hidupkan hotspot PC, tanda WiFi rumah atau benarkan kabel USB di Tetapan, kemudian muat semula QR.': 'No way for a phone to connect right now. Turn on the PC hotspot, trust your home WiFi or allow the USB cable in Settings, then refresh the QR.', 'Senyapkan PC': 'Mute PC', 'Halaman': 'Page', 'Mencari whisper.cpp untuk Windows…': 'Looking for whisper.cpp for Windows…', 'Membuka zip…': 'Unzipping…', 'Whisper sedia ✓': 'Whisper ready ✓', 'Mentranskrip… (boleh ambil masa)': 'Transcribing… (this can take a while)', 'Whisper belum dipasang': 'Whisper is not installed', 'Apa yang perlu dibuat?': 'What should be done?', 'Masa tidak difahami. Contoh: "daily 08:00", "weekdays 7:30", "jumaat 21:00", "2026-12-31 20:00"': 'Time not understood. Examples: "daily 08:00", "weekdays 7:30", "friday 21:00", "2026-12-31 20:00"', 'Butang tiada di hub': 'Button not found in the hub', 'PC tidak menjawab': 'The PC did not respond', 'Ejen PC belum sedia': 'The PC agent is not ready yet', 'deck tidak sah': 'invalid deck', 'OBS tidak dapat dihubungi. Pastikan OBS dibuka dan WebSocket Server dihidupkan.': 'Cannot reach OBS. Make sure OBS is open and the WebSocket Server is on.', 'OBS terputus': 'OBS disconnected', '✗ Claude Code tidak dijumpai. Pasang dulu, kemudian jalankan semula.': '✗ Claude Code not found. Install it first, then run again.', '✗ Node.js tidak dijumpai. Pasang Node.js LTS dari https://nodejs.org, kemudian jalankan semula.': '✗ Node.js not found. Install Node.js LTS from https://nodejs.org, then run again.', '✓ MCP "lekir" didaftarkan (Claude Code boleh guna lekir_say, lekir_alert, lekir_remind, lekir_emotion, lekir_status)': '✓ MCP "lekir" registered (Claude Code can use lekir_say, lekir_alert, lekir_remind, lekir_emotion, lekir_status)', '✓ Hook dipasang: Lekir akan beritahu bila Claude Code siap atau perlukan perhatian': '✓ Hook installed: Lekir will tell you when Claude Code is done or needs attention', 'Siap! Mulakan semula sesi Claude Code yang sedang dibuka.': 'Done! Restart any open Claude Code session.', 'Ada langkah yang gagal.': 'Some steps failed.', 'Bunyi PC disenyapkan': 'PC sound muted', 'Bunyi PC dibuka': 'PC sound on', 'Mic PC ditutup': 'PC mic off', 'Mic PC dibuka': 'PC mic on', 'Muzik dihentikan': 'Music stopped', 'PC dikunci': 'PC locked', 'Laman dibuka': 'Page opened', 'Folder dibuka': 'Folder opened', 'Ditaip': 'Typed', 'PC akan ditutup dalam 30 saat': 'The PC will shut down in 30 seconds', 'PC akan restart dalam 30 saat': 'The PC will restart in 30 seconds', 'Tutup PC dibatalkan': 'PC shutdown cancelled', 'Whisper belum dipasang di PC. Audio tetap disimpan; transkrip boleh dibuat kemudian dari panel Hub.': 'Whisper is not installed on the PC. The audio is still saved; you can transcribe it later from the Hub panel.', 'Claude Code belum dipasang di PC. Pasang dulu, kemudian log masuk dengan akaun Claude Pro.': 'Claude Code is not installed on the PC. Install it, then sign in with your Claude Pro account.',
    'Tiada phone Lekir bersambung': 'No Lekir phone connected', 'panduan': 'guide'
  };
  const P = [
    [/^WiFi dipercayai: (.+)$/, 'Trusted WiFi: $1'], [/^WiFi tidak dipercayai: (.+)$/, 'Untrusted WiFi: $1'],
    [/^WiFi "(.+)" dipercayai\. Phone dalam WiFi yang sama boleh bersambung\.$/, 'WiFi "$1" is trusted. Phones on the same WiFi can connect.'],
    [/^Percayai WiFi "(.+)"\? Jangan lakukan ini untuk WiFi kafe atau awam\.$/, 'Trust WiFi "$1"? Do not do this for cafe or public WiFi.'],
    [/^(\d+) jam$/, '$1 h'], [/^(\d+) scene dijumpai$/, '$1 scenes found'],
    [/^([✓○]) whisper\.cpp (ada|belum dipasang) · ([✓○]) model (\S+) (ada|belum dimuat turun)$/, (m, a, b, c, n, d) => `${a} whisper.cpp ${b === 'ada' ? 'installed' : 'not installed'} · ${c} model ${n} ${d === 'ada' ? 'ready' : 'not downloaded'}`],
    [/^Sedang merakam: (.+)$/, 'Recording now: $1'],
    [/^Claude Code sedang ubah (.+)…$/, 'Claude Code is changing $1…'], [/^Claude Code selesai dengan (.+)$/, 'Claude Code finished with $1'],
    [/^Kebenaran "(.+)" dimatikan di Hub(?: PC)?$/, (m, k) => `Permission "${({ 'tutup PC': 'shut down PC', 'restart PC': 'restart PC', 'menaip di PC': 'typing on the PC', 'tekan kekunci di PC': 'pressing keys on the PC', 'buka app': 'open apps', 'buka laman': 'open websites', 'kunci PC': 'lock PC', 'tangkap skrin': 'screenshot', mic: 'mic', volume: 'volume', muzik: 'music' })[k] || k}" is turned off in the hub`],
    [/^Hari bekerja (\d\d:\d\d)$/, 'Weekdays $1'], [/^Setiap hari (\d\d:\d\d)$/, 'Every day $1'], [/^Hujung minggu (\d\d:\d\d)$/, 'Weekends $1'],
    [/^Terakhir: (.+)$/, 'Last: $1'],
    [/^Muat turun whisper\.cpp ?(\d+%)?$/, (m, p) => `Downloading whisper.cpp ${p || ''}`.trim()], [/^Siap: (\d+) segmen$/, 'Done: $1 segments'],
    [/^Volume (\d+)%$/, 'Volume $1%'], [/^Membuka (.+)$/, 'Opening $1'], [/^Tangkapan skrin disimpan: (.+)$/, 'Screenshot saved: $1'],
    [/^✓ Claude Code: (.+)$/, '✓ Claude Code: $1'], [/^✓ Node: (.+?)( \(Electron Hub sebagai Node\))?$/, (m, n, e) => `✓ Node: ${n}${e ? ' (Electron Hub as Node)' : ''}`],
    [/^✗ Gagal daftar MCP: (.*)$/s, '✗ Could not register MCP: $1'], [/^✓ Sandaran: (.+)$/, '✓ Backup: $1'], [/^✗ Hook: (.+)$/, '✗ Hook: $1'],
    [/^((?:Ahad|Isnin|Selasa|Rabu|Khamis|Jumaat|Sabtu)(?:, (?:Ahad|Isnin|Selasa|Rabu|Khamis|Jumaat|Sabtu))*) (\d\d:\d\d)$/, (m, d, t) => d.replace(/Ahad|Isnin|Selasa|Rabu|Khamis|Jumaat|Sabtu/g, x => ({ Ahad: 'Sun', Isnin: 'Mon', Selasa: 'Tue', Rabu: 'Wed', Khamis: 'Thu', Jumaat: 'Fri', Sabtu: 'Sat' })[x]) + ' ' + t],
    [/^· (akaun claude\.ai|peribadi|plugin)$/, (m, a) => '· ' + ({ 'akaun claude.ai': 'claude.ai account', peribadi: 'personal', plugin: 'plugin' })[a]],
    [/^transkrip ✓ · minit ✓$/, 'transcript ✓ · minutes ✓'],
    [/^(\S+) · ([\d.]+ [MG]B) · (.+)$/, (m, n, sz, d) => `${n} · ${sz} · ${({ 'laju, kurang tepat': 'fast, less accurate', laju: 'fast', 'seimbang (disyorkan)': 'balanced (recommended)', 'tepat, perlahan': 'accurate, slow', 'paling tepat untuk PC laju': 'most accurate for fast PCs', 'paling tepat, perlukan PC kuat': 'most accurate, needs a strong PC' })[d] || d}`]
  ];
  let lang = 'ms';
  function t(s) {
    if (lang !== 'en' || s == null) return s;
    const str = String(s), core = str.trim(); if (!core) return str;
    let out = D[core];
    if (out == null) for (const [re, rep] of P) if (re.test(core)) { out = core.replace(re, rep); break; }
    return out == null ? str : str.replace(core, out);
  }
  const O = '__lkOrig';
  function tr(n) {
    if (n.nodeType === 3) {
      const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|CODE)$/.test(p.nodeName) || (p.closest && p.closest('#logList,[data-noi18n]'))) return;
      const out = t(n.data); if (out !== n.data) { n[O] = n.data; n.data = out; }
    } else if (n.nodeType === 1 && n.getAttribute) {
      for (const a of ['placeholder', 'title']) { const v = n.getAttribute(a); if (v) { const o = t(v); if (o !== v) { n[O + a] = v; n.setAttribute(a, o); } } }
    }
  }
  function walk(root) { tr(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = w.nextNode())) tr(n); }
  function restore() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n;
    while ((n = w.nextNode())) { if (n[O] != null) { n.data = n[O]; n[O] = null; } for (const a of ['placeholder', 'title']) if (n[O + a]) { n.setAttribute(a, n[O + a]); n[O + a] = null; } }
  }
  new MutationObserver(list => {
    if (lang !== 'en') return;
    for (const m of list) { if (m.type === 'childList') m.addedNodes.forEach(walk); else tr(m.target); }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title'] });
  const nativeConfirm = window.confirm.bind(window);
  window.confirm = msg => nativeConfirm(t(msg));
  window.panelI18n = {
    t, get lang() { return lang; },
    set(l) { lang = l === 'en' ? 'en' : 'ms'; document.documentElement.lang = lang; if (lang === 'en') walk(document.body); else restore(); }
  };
})();
