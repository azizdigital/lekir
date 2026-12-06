/* Lekir · bahasa antara muka: Bahasa Melayu (asal) atau English.
   Teks UI ditulis dalam BM. Bila English dipilih, kamus di bawah menterjemah:
   - setiap nod teks & atribut (placeholder, title, aria-label) yang muncul dalam DOM (MutationObserver)
   - teks yang Lekir sebut sendiri (pengumuman, jawapan pantas) melalui L.t()
   Jawapan AI tidak disentuh (AI menjawab ikut bahasa pemilik). */
(function () {
  'use strict';
  const L = window.L;
  if (!L.S.uiLang) { L.S.uiLang = /^ms|^id/i.test(navigator.language || '') ? 'ms' : 'en'; L.save(); }

  const D = {
    /* --- skrin utama & HTML --- */
    'Waktu solat': 'Prayer times', 'Jam & solat': 'Clock & prayer', 'Terjemah': 'Translate', 'App saya': 'My apps', 'Mesyuarat': 'Meeting', 'Ingatan': 'Memory',
    'Mula rakam': 'Start recording', 'Ingatan Lekir': 'Lekir\'s memory', 'Rahsia': 'Secret', 'Simpan': 'Save',
    'Fakta "rahsia" kekal dalam phone dan tidak dihantar kepada AI.': '"Secret" facts stay on this phone and are never sent to any AI.',
    'Jawab "ya" atau "tak", atau tunjuk ibu jari.': 'Answer "yes" or "no", or show a thumb.', 'Tak': 'No', 'Ya': 'Yes',
    'Tekan untuk henti': 'Tap to stop', 'Tunda 5 minit': 'Snooze 5 min', 'Halakan kamera ke QR di Lekir Hub (PC)': 'Point the camera at the QR in Lekir Hub (PC)', 'Batal': 'Cancel',
    'Tekan untuk bangunkan Lekir': 'Tap to wake Lekir', 'Lekir perlukan mikrofon dan kamera.': 'Lekir needs the microphone and camera.',
    'Muka Lekir': 'Lekir\'s face', 'Jam dan solat': 'Clock and prayer', 'Kawalan': 'Controls', 'Cakap': 'Talk', 'Kamera live': 'Live camera', 'Taip': 'Type', 'Hantar': 'Send',
    'Kembali': 'Back', 'Dari': 'From', 'Tukar arah': 'Swap', 'Ke': 'To', 'Saya cakap': 'I speak', 'Orang lain cakap': 'They speak', 'Terjemah dari kamera': 'Translate from camera',
    'Tutup app': 'Close app', 'Henti audio': 'Stop audio', 'Imbas QR': 'Scan QR', 'Taip mesej...': 'Type a message...', 'Tambah fakta, contoh: Saya suka kopi tanpa gula': 'Add a fact, e.g. I like coffee without sugar',
    /* --- status & ui.js --- */
    'Mendengar…': 'Listening…', 'Berfikir…': 'Thinking…', 'Merakam mesyuarat': 'Recording meeting', 'Ya?': 'Yes?', 'Mikrofon tidak dibenarkan': 'Microphone not allowed',
    'Pengecaman suara tiada; guna papan kekunci': 'Speech recognition unavailable; use the keyboard', 'Tak dengar la… cuba lagi?': 'Didn\'t catch that… try again?',
    'Kejap ya…': 'One moment…', 'Sekejap, saya cari…': 'Hang on, let me look…', 'Hmm, biar saya fikir…': 'Hmm, let me think…',
    'Masukkan kunci Gemini dalam Settings untuk Mod Live.': 'Add a Gemini key in Settings for Live mode.', 'Had percuma Mod Live dah habis. Saya guna mod biasa dulu.': 'The free Live quota is used up. I will use classic mode for now.',
    'Kunci Gemini ditolak untuk Mod Live.': 'The Gemini key was rejected for Live mode.', 'Model Live tidak tersedia. Tukar model dalam Settings.': 'Live model unavailable. Change it in Settings.',
    'Mikrofon tidak dibenarkan.': 'Microphone not allowed.', 'Mod Live tak dapat disambung. Saya guna mod biasa.': 'Could not connect Live mode. Using classic mode.', 'Mod Live terputus.': 'Live mode disconnected.',
    'Eh, geli la!': 'Hey, that tickles!', 'Pening saya!': 'I\'m dizzy!', 'Okay okay, saya bangun!': 'Okay okay, I\'m awake!', 'Ada notifikasi dari PC.': 'There\'s a notification from your PC.',
    'Ya atau tak?': 'Yes or no?', 'Pomodoro selesai. Tahniah!': 'Pomodoro complete. Well done!', 'Masa tamat!': 'Time\'s up!', 'Selesai untuk hari ini': 'All done for today', 'Memuatkan…': 'Loading…', 'Tetapkan bandar di Settings': 'Set your city in Settings',
    'Sambung Hub PC untuk butang PC': 'Connect the PC Hub for PC buttons', 'Online · Gemini': 'Online · Gemini', 'Offline · ML Kit': 'Offline · ML Kit', 'Offline tidak tersedia': 'Offline unavailable',
    'Saya:': 'Me:', 'Dia:': 'Them:', 'Henti dan simpan': 'Stop and save', 'Offline · Whisper di PC': 'Offline · Whisper on PC', 'PC tak bersambung · audio disimpan dalam phone': 'PC not connected · audio kept on phone',
    'Transkrip akan muncul di sini.': 'The transcript will appear here.', 'Padam': 'Delete', 'Belum ada ingatan.': 'No memories yet.', 'Tahan butang ini untuk guna': 'Hold this button to use it',
    'Tak dengar. Cuba lagi.': 'Didn\'t hear that. Try again.', 'Awak': 'You', 'Dia': 'Them', 'Gagal terjemah': 'Translation failed', '(teks dalam gambar)': '(text in image)', 'PC: terputus': 'PC: disconnected',
    'Reboot memori saya sekarang?': 'Reboot my memory core now?', 'Reboot selesai. Semua memori saya selamat, dan saya rasa segar semula!': 'Reboot complete. All my memories are safe, and I feel brand new!',
    'Fokus': 'Focus', 'Rehat': 'Break', 'Hub PC tidak bersambung': 'PC Hub not connected', 'Gagal': 'Failed', 'Timer 5 minit bermula': '5 minute timer started',
    'Sijil PC tak sepadan. Pair semula dengan QR.': 'PC certificate mismatch. Pair again with the QR.', 'Kamera tidak dibenarkan.': 'Camera not allowed.',
    'Mula rakam mesyuarat? Pastikan semua peserta tahu mesyuarat ini dirakam.': 'Start recording the meeting? Make sure everyone knows it is being recorded.', 'Dibatalkan': 'Cancelled',
    'Rakaman bermula; transkrip di PC.': 'Recording started; transcript on the PC.',
    'Tiada kunci Gemini untuk terjemah online': 'No Gemini key for online translation', 'Terjemah offline perlukan APK Lekir': 'Offline translation needs the Lekir APK', 'APK sahaja': 'APK only',
    'Claude sedang bekerja…': 'Claude is working…', 'Salin log sesi ini': 'Copy this session log', 'Maaf, saya tersasul bahasa. Boleh ulang soalan tadi?': 'Sorry, I slipped into another language. Could you repeat the question?', 'Belum. Saya cuba sambung ke Hub PC tapi tak dapat. Pastikan Lekir Hub dibuka di PC dan phone guna hotspot PC atau WiFi yang dipercayai.': 'Not yet. I am trying to reach the PC Hub but cannot. Make sure Lekir Hub is open on the PC and the phone is on the PC hotspot or a trusted WiFi.', 'Belum. Phone ini belum di-pair dengan PC. Buka Lekir Hub di PC, kemudian Settings › Hub PC › Pair dengan PC dan imbas QR.': 'Not yet. This phone is not paired with a PC. Open Lekir Hub on the PC, then Settings › PC Hub › Pair with PC and scan the QR.', 'Gagal kemas kini waktu solat. Cuba lagi bila ada internet.': 'Could not update prayer times. Try again when online.', '(kosong)': '(empty)', 'tahan': 'hold', 'rahsia': 'secret', 'Tutup': 'Close', 'Kompas kiblat': 'Qibla compass', 'ANDA': 'YOU', 'Hujan renyai': 'Light showers', 'Saya perlukan bandar awak dulu. Tetapkan di Settings.': 'I need your city first. Set it in Settings.', 'العربية Arab': 'العربية Arabic', 'Cuaca, banjir, laut dan keadaan offshore ikut profil lokasi (Kemaman, Irong Barat dan lain-lain)': 'Weather, floods, sea and offshore conditions by location profile (Kemaman, Irong Barat and others)', 'Panduan dan pemantauan cuaca offshore: angin, ombak, swell, pasang surut, ribut petir, kapal': 'Offshore weather guide and monitoring: wind, waves, swell, tides, thunderstorms, vessels', 'Pemantauan banjir dan cuaca di darat: paras sungai JPS, hujan, risiko banjir, amaran MET': 'Onshore flood and weather monitoring: JPS river levels, rain, flood risk, MET warnings', 'Panduan doa solat, wirid dan zikir, doa harian': 'Guide to prayers in solat, wirid and zikir, daily duas', 'Doa dalam solat, wirid dan zikir selepas solat, doa harian, dengan audio bacaan': 'Prayers in solat, wirid and zikir after solat, daily duas, with recitation audio', 'Penjejak kecergasan harian': 'Daily fitness tracker', 'Sekejap, saya jawab soalan sebelum ini dulu.': 'One moment, I am answering the previous question first.', 'memuat turun': 'downloading', 'Terlepas semasa phone mati': 'Missed while the phone was off', 'Gagal simpan rakaman dalam pelayar': 'Could not save the recording in the browser', 'Storan phone penuh: rakaman mesyuarat mungkin tidak lengkap': 'Phone storage is full: the meeting recording may be incomplete', 'Rendah': 'Low', 'Tinggi': 'High', 'Sebut fakta yang hendak dilupakan dengan lebih jelas.': 'Say the fact to forget more clearly.', 'Fakta itu tiada dalam ingatan.': 'That fact is not in memory.', 'Wake word offline tiada dalam APK ini.': 'Offline wake word is not in this APK.', 'Bersedia: sebut': 'Get ready: say', 'sekali, macam biasa awak panggil': 'once, the way you normally call it', 'Sebut "Lekir" sekarang!': 'Say "Lekir" now!', 'Mic tak dapat dibuka': 'Could not open the mic', 'Tak dengar apa-apa. Cuba lagi dengan suara lebih kuat.': 'Heard nothing. Try again a bit louder.', 'Sekarang sebut ayat biasa TANPA nama, contohnya "Selamat pagi, hari ini cuaca panas"…': 'Now say a normal sentence WITHOUT the name, e.g. "Good morning, it is hot today"…', 'Cakap ayat biasa sekarang (tanpa "Lekir")': 'Say a normal sentence now (without "Lekir")', 'Menganalisis sebutan awak…': 'Analysing your pronunciation…', 'Lekir kenal sebutan awak': 'Lekir knows how you say it', 'dikesan': 'detected', 'ada salah dengar pada ayat biasa, cuba "Rendah"': 'it misheard a normal sentence, try "Low"', 'Kepekaan': 'Sensitivity', 'Kurang jelas': 'Not clear enough', 'Cuba lagi di tempat senyap, sebut dengan jelas. Atau guna Google untuk wake word.': 'Try again somewhere quiet and say it clearly. Or use Google for the wake word.', 'Enjin wake word': 'Wake word engine', 'Offline: dengar tanpa henti, tanpa internet': 'Offline: always listening, no internet', 'Google (online)': 'Google (online)', 'Kepekaan wake word': 'Wake word sensitivity', 'Rendah (kurang salah dengar)': 'Low (fewer false wakes)', 'Sederhana': 'Medium', 'Tinggi (lebih mudah dengar)': 'High (hears more easily)', 'Ajar sebutan "Lekir" (1 minit)': 'Teach how I say "Lekir" (1 minute)', 'Sekarang guna Google.': 'Using Google now.', 'Belum diajar. Tekan "Ajar sebutan" supaya Lekir kenal cara awak sebut namanya.': 'Not taught yet. Press "Teach" so Lekir learns how you say its name.', 'Sudah diajar': 'Taught', 'Wake word kini offline. Ajar sebutan nama di Settings › Suara supaya Lekir lebih mudah dengar.': 'The wake word is now offline. Teach it how you say the name in Settings › Voice so Lekir hears you more easily.', 'Maaf, ada ralat tadi. Cuba tanya sekali lagi.': 'Sorry, something went wrong. Please ask again.', 'Bahasa': 'Language', 'Bercakap sekarang': 'Speak now', 'Bunyi latar hampir sama kuat dengan suara: tempat bising atau mic kurang jelas.': 'Background noise is almost as loud as your voice: noisy place or unclear mic.', 'Bunyi sepatutnya keluar di': 'Sound should come out of', 'Dengar suara Lekir di tempat itu? Jika tidak, bunyi tersalah laluan: hantar log kepada Claude.': 'Did you hear Lekir there? If not, sound is going the wrong way: send the log to Claude.', 'Dengar: bunyi "ding", kemudian Lekir bercakap.': 'Listen: a "ding", then Lekir speaks.', 'Earbud bersambung tapi tidak aktif': 'Earbuds connected but not active', 'Earbud': 'Earbuds', 'Gemini dengar': 'Gemini heard', 'Gemini gagal': 'Gemini failed', 'Gemini sangka bahasa lain: audio kurang jelas. Cuba tanpa earbud untuk banding.': 'Gemini thought it was another language: audio is unclear. Try without earbuds to compare.', 'Google dengar': 'Google heard', 'Google tak dengar apa-apa. Cuba lebih dekat dengan mic, atau semak "Rakam 5 saat".': 'Google heard nothing. Get closer to the mic, or check "Record 5 seconds".', 'Kejelasan': 'Clarity', 'Menghantar rakaman ke Gemini…': 'Sending the recording to Gemini…', 'Mic OK: suara jelas dan cukup kuat.': 'Mic OK: voice is clear and loud enough.', 'Mic': 'Mic', 'Mikrofon tidak dapat dibuka': 'Could not open the microphone', 'Nama "Lekir" TIDAK dikesan dalam ayat ini.': 'The name "Lekir" was NOT detected in this sentence.', 'Nama "Lekir" dikesan ✓': 'The name "Lekir" was detected ✓', 'Pengecaman suara Google tiada pada peranti ini.': 'Google speech recognition is not available on this device.', 'Peranti ini (penyemak imbas)': 'This device (browser)', 'Perlu internet untuk ujian ini.': 'This test needs internet.', 'Perlu kunci Gemini dalam Settings dahulu.': 'Add a Gemini key in Settings first.', 'Rakaman tadi jelas? Kalau pelik/berdesir, masalah pada mic. Kalau jelas, tekan "Uji apa Gemini dengar".': 'Was the recording clear? If it sounded odd or hissy, the mic is the problem. If clear, press "Test what Gemini hears".', 'Ralat': 'Error', 'Sekarang main balik apa yang Gemini dengar (16 kHz)…': 'Now playing back what Gemini hears (16 kHz)…', 'Semak kebenaran mikrofon untuk Lekir.': 'Check the microphone permission for Lekir.', 'Speaker phone': 'Phone speaker', 'Suara terlalu kuat sampai pecah: jauhkan sedikit.': 'Voice is so loud it distorts: move a little further away.', 'Suara terlalu perlahan: dekatkan mic / cakap lebih kuat.': 'Voice is too quiet: move closer to the mic / speak louder.', 'Suara': 'Voice', 'Tiada suara masuk langsung: mic mungkin salah (contoh earbud tak aktif) atau disekat.': 'No voice is coming in: wrong mic (e.g. earbuds not active) or blocked.', 'bunyi keluar': 'sound out', 'latar': 'background', 'pecah': 'distortion', 'sebut "Lekir, pukul berapa sekarang?"': 'say "Lekir, what time is it?"', 'sebut ayat biasa, contohnya "Lekir, apa cuaca hari ini?"': 'say a normal sentence, e.g. "Lekir, what is the weather today?"', 'suara': 'voice', 'Ujian suara & bunyi': 'Voice & sound tests', 'Untuk tahu masalah pada mic, bunyi atau AI. Buat ikut turutan. Keputusan juga masuk log diagnostik.': 'Find out whether the problem is the mic, the sound or the AI. Do them in order. Results also go into the diagnostic log.', '1. Uji speaker / earbud': '1. Test speaker / earbuds', '2. Rakam 5 saat + main balik': '2. Record 5 seconds + play back', '3. Uji Google dengar': '3. Test what Google hears', '4. Uji apa Gemini dengar': '4. Test what Gemini hears', 'Earbud Bluetooth': 'Bluetooth earbuds', 'Auto: mic + suara di earbud bila bersambung': 'Auto: mic + voice on earbuds when connected', 'Matikan (ikut Android)': 'Off (let Android decide)', 'Tap earbud = panggil / hentikan Lekir': 'Tap earbud = call / stop Lekir', 'Earbud disambung: mic dan suara Lekir di earbud': 'Earbuds connected: mic and Lekir\'s voice on earbuds', 'Earbud terputus: guna mic dan speaker phone': 'Earbuds disconnected: using phone mic and speaker', 'Benarkan "Peranti berdekatan" untuk Lekir di setting Android.': 'Allow "Nearby devices" for Lekir in Android settings.', 'Tiada earbud bersambung.': 'No earbuds connected.', 'Earbud:': 'Earbuds:', 'mic + suara di earbud': 'mic + voice on earbuds', 'Salin log 3 hari': 'Copy 3-day log', 'Pilih zon JAKIM di Settings': 'Pick a JAKIM zone in Settings', 'Muat waktu solat JAKIM…': 'Loading JAKIM prayer times…', 'Okay, saya muat waktu solat rasmi JAKIM sekarang.': 'Okay, loading the official JAKIM prayer times now.',
    'Saya tak dapat tentukan zon JAKIM. Pilih zon di Settings dulu.': 'I could not work out the JAKIM zone. Pick a zone in Settings first.', 'Tak dapat muat data JAKIM sekarang. Saya teruskan guna kiraan dalam phone.': 'Could not load JAKIM data right now. I will keep using the phone calculation.',
    'Lekir guna waktu solat dalam phone (tanpa internet). Untuk data rasmi JAKIM sebulan, cakap "Lekir, kemas kini waktu solat JAKIM".': 'Lekir uses prayer times from the phone (offline). For a month of official JAKIM data, say "Lekir, update JAKIM prayer times".', 'Kiblat': 'Qibla', 'Arah kiblat': 'Qibla direction', 'Zon JAKIM': 'JAKIM zone', 'Kiraan': 'Calculated',
   
    'Kiraan dalam phone (kaedah JAKIM, beza 1-2 minit). Data rasmi dimuat bila ada internet.': 'Calculated on the phone (JAKIM method, 1-2 minutes difference). Official data loads when online.',
    'Letak phone rata. Jauhkan dari besi/magnet. Jika jarum tak bergerak, halakan huruf U ke utara.': 'Hold the phone flat, away from metal/magnets. If the needle does not move, point the U to north.',
    'Kompas tidak dikesan. Halakan huruf U ke utara dengan kompas biasa; jarum hijau menunjukkan kiblat.': 'No compass detected. Point the U to north using a normal compass; the green needle shows the qibla.',
    'Phone menghadap kiblat.': 'The phone is facing the qibla.', 'Boleh potong cakap Lekir dengan suara (guna earphone sahaja; dengan speaker phone biar mati)': 'Interrupt Lekir by voice (earphones only; leave off on speaker phone)', 'Berfikir…': 'Thinking…', 'Menyambung ke Gemini…': 'Connecting to Gemini…', 'Menunggu jawapan Gemini…': 'Waiting for Gemini…', 'Gemini sedang dengar…': 'Gemini is listening…',
    'Tiada internet': 'No internet', 'Internet kembali': 'Internet is back', 'Muat turun model transkrip': 'Downloading transcript model', 'Kemas transkrip mesyuarat': 'Refining meeting transcript',
    'Diagnostik': 'Diagnostics', 'Salin log': 'Copy log', 'Tunjuk 30 baris terakhir': 'Show last 30 lines', 'Log disalin. Tampal dalam chat Claude.': 'Log copied. Paste it into the Claude chat.',
    'Tak dapat salin. Tekan "Tunjuk" dan ambil gambar skrin.': 'Could not copy. Tap "Show" and take a screenshot.',
    'Rekod masa Lekir (sambungan Live, berapa lama Gemini menjawab, panggilan internet, muat suara). Disimpan dalam phone 3 hari, kekal walaupun Lekir ditutup. Tiada kunci API atau isi perbualan penuh.': 'Lekir timing log (Live connection, how long Gemini takes, internet calls, voice loading). Kept on the phone for 3 days, even after Lekir is closed. No API keys or full conversations.', 'Persona': 'Persona', 'Lekir (asal)': 'Lekir (original)', 'Nama persona ini': 'This persona\'s name', 'Nama pilihan awak. Wake word kekal "Lekir".': 'Any name you like. The wake word stays "Lekir".',
    'Suara mod biasa': 'Classic mode voice', 'Dalam Lekir (offline, BM + English)': 'Built into Lekir (offline, Malay + English)', 'Dalam Lekir (tiada dalam APK ini)': 'Built into Lekir (not in this APK)', 'Enjin Android (Google)': 'Android engine (Google)', 'Gambar tidak diambil': 'No photo taken', 'Kamera belakang': 'Back camera', 'Kamera depan': 'Front camera', 'Tukar kamera': 'Switch camera', 'Ambil gambar': 'Take photo', 'Kamera': 'Camera',
    'Halakan kamera, kemudian tekan butang bulat': 'Aim the camera, then tap the round button', 'Tunjuk benda tu, kemudian tekan butang bulat': 'Show me the thing, then tap the round button',
    'Halakan kamera ke tulisan, kemudian tekan butang bulat': 'Aim the camera at the text, then tap the round button', 'Okay, tak jadi ambil gambar.': 'Okay, no photo then.',
    'Okay, kamera belakang. Tanya "ini apa?" bila dah sedia.': 'Okay, back camera. Ask "what is this?" when you\'re ready.', 'Okay, kamera depan.': 'Okay, front camera.', 'Terjemah dari kamera perlukan internet': 'Camera translation needs internet', 'Fail azan disimpan': 'Azan file saved', 'Dipadam': 'Deleted',
    'Memuat turun pakej bahasa…': 'Downloading language packs…', 'QR ini bukan QR Lekir Hub': 'This is not a Lekir Hub QR', 'Terima kasih!': 'Thank you!', 'Kebenaran ditolak. Boleh benarkan kemudian di setting app.': 'Permission denied. You can allow it later in the app settings.',
    'Putuskan pairing dengan PC?': 'Unpair from the PC?', 'Padam sejarah sembang?': 'Delete chat history?',
    /* --- deck --- */
    'Pomodoro 25': 'Pomodoro 25', 'Timer 5 minit': '5 min timer', 'Rakam mesyuarat': 'Record meeting', 'Ini apa?': 'What is this?', 'Tukar gaya': 'Change look',
    'Mute mic': 'Mute mic', 'Volume turun': 'Volume down', 'Volume naik': 'Volume up', 'Senyap': 'Mute', 'Main / jeda': 'Play / pause', 'Lagu sebelum': 'Previous song', 'Lagu seterusnya': 'Next song',
    'Tangkap skrin': 'Screenshot', 'Kunci PC': 'Lock PC', 'Mula / henti rakam': 'Start / stop recording', 'Mula / henti live': 'Start / stop live', 'Mute mic OBS': 'Mute OBS mic', 'Jeda rakaman': 'Pause recording',
    'Simpan (Ctrl+S)': 'Save (Ctrl+S)', 'Taip salam': 'Type greeting', 'Folder Lekir': 'Lekir folder', 'Kerja': 'Work',
    /* --- settings --- */
    'Bahasa / Language': 'Language / Bahasa', 'Rupa': 'Look', 'Identiti': 'Identity', 'Otak AI': 'AI brain', 'Suara & Mod Live': 'Voice & Live mode', 'Kamera': 'Camera', 'Solat & cuaca': 'Prayer & weather',
    'Hub PC': 'PC Hub', 'Terjemah offline': 'Offline translation', 'Penggunaan hari ini': 'Usage today', 'Data': 'Data',
    'Tukar gaya ikut masa (HUD siang, minimal malam)': 'Change look by time (HUD by day, minimal at night)', 'Warna mata': 'Eye colour', 'Ikut gaya': 'Match look', 'Hijau': 'Green', 'Hijau Lekir': 'Lekir green', 'Hijau lembut': 'Soft green', 'Kuning': 'Yellow', 'Merah jambu': 'Pink', 'Ungu': 'Purple', 'Putih': 'White',
    'Lindungi skrin OLED (anjak sedikit setiap 2 minit)': 'Protect OLED screen (shift slightly every 2 minutes)', 'Malapkan skrin bila idle': 'Dim screen when idle', 'Tidur waktu malam (11 malam – 6 pagi), skrin gelap': 'Sleep at night (11 pm – 6 am), dark screen',
    'Tunjuk jam selepas idle (saat)': 'Show clock after idle (seconds)', 'Nama robot (juga wake word)': 'Robot name (also the wake word)', 'Nama awak': 'Your name', 'Personaliti': 'Personality',
    'Campur (ikut situasi)': 'Mixed (by situation)', 'Ceria & kelakar': 'Cheerful & funny', 'Tenang & sopan': 'Calm & polite', 'Nakal sikit': 'A bit cheeky', 'Nama phone ini': 'This phone\'s name', 'Contoh: P30 Meja kerja. Dipaparkan di Hub PC.': 'Example: P30 Desk. Shown in the PC Hub.',
    'Kunci Gemini (percuma)': 'Gemini key (free)', 'Dapatkan di': 'Get it at', '. Diperlukan untuk Mod Live dan sembang.': '. Needed for Live mode and chat.', 'Kunci Groq (percuma, backup)': 'Groq key (free, backup)',
    'Soalan susah guna Claude melalui pelan Pro (Hub PC)': 'Use Claude via the Pro plan for hard questions (PC Hub)', 'Kunci API Claude (pilihan)': 'Claude API key (optional)', 'Hanya jika mahu Claude bila PC tutup. Dibilkan ikut guna.': 'Only if you want Claude when the PC is off. Billed per use.',
    'Model Gemini (sembang)': 'Gemini model (chat)', 'Model Groq': 'Groq model', 'Cara utama bersembang': 'Main way to chat', 'Mod Live (masa nyata)': 'Live mode (real time)', 'Mod biasa (dengar → jawab)': 'Classic mode (listen → answer)',
    'Model Live': 'Live model', 'Jika Mod Live gagal, cuba gemini-3.1-flash-live-preview.': 'If Live mode fails, try gemini-3.1-flash-live-preview.', 'Suara Mod Live': 'Live mode voice', 'Tutup sesi Live selepas senyap (saat)': 'Close Live session after silence (seconds)',
    'Mikrofon': 'Microphone', 'Wake word (panggil nama)': 'Wake word (call my name)', 'Tekan untuk cakap sahaja': 'Push to talk only', 'Dengar terus (tanpa nama)': 'Always listening (no name)', 'Bahasa dengar (mod biasa)': 'Listening language (classic mode)', 'Bahasa Melayu': 'Bahasa Melayu',
    'Kelajuan cakap (0.7 – 1.5)': 'Speech rate (0.7 – 1.5)', 'Nada suara (0.6 – 2)': 'Voice pitch (0.6 – 2)', 'Terus dengar selepas menjawab': 'Keep listening after answering', 'Bercakap juga bila saya taip': 'Speak replies when I type',
    'Buka setting suara Android (TTS)': 'Open Android voice settings (TTS)', 'Mata ikut muka saya': 'Eyes follow my face', 'Isyarat tangan: tapak tangan = panggil/berhenti, ibu jari = ya/tak': 'Hand gestures: palm = call/stop, thumbs = yes/no', 'Terbalikkan arah pandangan': 'Mirror gaze direction',
    'Bandar': 'City', 'Untuk cuaca dan zon solat automatik.': 'For weather and automatic prayer zone.',
    'Peringatan sebelum waktu (minit, 0 = tiada)': 'Reminder before prayer (minutes, 0 = none)', 'Mainkan azan bila masuk waktu': 'Play azan at prayer time', 'Pilih fail azan': 'Choose azan file', 'Fail azan Subuh': 'Subuh azan file',
    'Guna rakaman azan yang awak ada hak untuk guna. Tanpa fail, Lekir bunyikan loceng lembut.': 'Use an azan recording you have the right to use. Without a file, Lekir plays a soft chime.', 'Briefing pagi (cuaca, solat, peringatan)': 'Morning brief (weather, prayer, reminders)',
    'Belum dipair dengan PC.': 'Not paired with a PC yet.', 'Dipair dengan': 'Paired with', 'bersambung': 'connected', 'tidak bersambung': 'not connected', '· bersambung': '· connected', '· tidak bersambung': '· not connected', 'Ini muka Lekir di PC: bersambung terus ke Hub ini, tiada pairing diperlukan.': 'This is Lekir\'s face on the PC: connected directly to this Hub, no pairing needed.',
    'Pair semula (imbas QR)': 'Pair again (scan QR)', 'Pair dengan PC (imbas QR)': 'Pair with PC (scan QR)', 'Putuskan': 'Unpair', 'Sambungan PC perlukan APK Lekir (Chrome sekat PWA daripada bercakap dengan alamat dalam rumah).': 'PC connection needs the Lekir APK (Chrome blocks web apps from talking to home network addresses).',
    'Muat turun pakej bahasa (lebih kurang 30MB setiap satu): BM, English, Mandarin, Tamil, Arab.': 'Download language packs (about 30 MB each): Malay, English, Mandarin, Tamil, Arabic.', 'Muat turun pakej bahasa': 'Download language packs', 'Terjemah offline perlukan APK Lekir.': 'Offline translation needs the Lekir APK.',
    'minit Live': 'Live minutes', 'soalan Gemini': 'Gemini questions', 'soalan Groq': 'Groq questions', 'soalan Claude': 'Claude questions', 'carian': 'searches', 'jawapan offline': 'offline answers',
    'Benarkan jalan di belakang (bateri)': 'Allow background running (battery)', 'Jadikan Lekir skrin utama': 'Make Lekir the home screen', 'Kebenaran app': 'App permissions',
    'Huawei: Settings › Apps › Launch › Lekir › "Manage manually", hidupkan ketiga-tiga suis.': 'Huawei: Settings › Apps › Launch › Lekir › "Manage manually", turn on all three switches.', 'Ulang setup': 'Run setup again', 'Padam sejarah sembang': 'Delete chat history',
    'Charon · lelaki, tenang': 'Charon · male, calm', 'Puck · lelaki, ceria': 'Puck · male, upbeat', 'Fenrir · lelaki, bersemangat': 'Fenrir · male, excitable', 'Orus · lelaki, tegas': 'Orus · male, firm',
    'Kore · perempuan, tegas': 'Kore · female, firm', 'Aoede · perempuan, santai': 'Aoede · female, breezy', 'Leda · perempuan, muda': 'Leda · female, youthful', 'Zephyr · perempuan, ceria': 'Zephyr · female, bright',
    /* --- mesyuarat offline --- */
    'Transkrip: Whisper di PC': 'Transcript: Whisper on PC', 'Transkrip: dalam phone (offline)': 'Transcript: on this phone (offline)', 'Rakam sahaja · transkrip kemudian': 'Recording only · transcript later',
    'Transkrip offline dalam phone ✓': 'Offline transcript on this phone ✓', 'Muat turun model di Settings untuk transkrip offline': 'Download a model in Settings for offline transcripts',
    '● Merakam': '● Recording', 'Mengemas transkrip': 'Polishing transcript', 'Menunggu PC': 'Waiting for PC', 'Menghantar ke PC': 'Sending to PC', 'PC sedang memproses': 'PC is processing',
    'Disimpan di PC ✓': 'Saved on PC ✓', 'dikemas': 'polished', 'Kemas semula': 'Polish again', 'Hantar ke PC': 'Send to PC', 'Belum ada rakaman.': 'No recordings yet.',
    'Model transkrip belum dimuat turun': 'Transcript model not downloaded yet', 'Rakaman ini belum disimpan di PC. Padam juga?': 'This recording is not saved on the PC yet. Delete anyway?',
    'Padam rakaman ini dari phone?': 'Delete this recording from the phone?', 'Mesyuarat': 'Meeting', 'Mesyuarat disimpan di PC ✓': 'Meeting saved on the PC ✓',
    'Rakaman bermula; transkrip offline dalam phone.': 'Recording started; offline transcript on this phone.', 'Rakaman bermula; audio disimpan dalam phone. Transkrip dibuat kemudian.': 'Recording started; audio kept on the phone. Transcript later.',
    'Model transkrip sedia ✓': 'Transcript model ready ✓', 'Muat turun model gagal:': 'Model download failed:', 'Memuat turun model transkrip…': 'Downloading transcript model…', 'Padam model transkrip ini dari phone?': 'Delete this transcript model from the phone?',
    'Transkrip mesyuarat offline': 'Offline meeting transcripts', 'Transkrip offline dalam phone perlukan APK Lekir. Tanpanya, transkrip dibuat oleh Hub PC.': 'Offline transcripts on the phone need the Lekir APK. Without it, the PC Hub makes transcripts.',
    'Cip phone ini tidak menyokong transkrip offline. Transkrip akan dibuat oleh Hub PC.': 'This phone\'s chip does not support offline transcripts. The PC Hub will make them.', 'Enjin transkrip tiada dalam APK ini. Kemas kini Lekir ke versi terbaharu.': 'The transcript engine is not in this APK. Update Lekir to the latest version.',
    'tiny · 75 MB · paling laju': 'tiny · 75 MB · fastest', 'base · 142 MB · seimbang (disyorkan)': 'base · 142 MB · balanced (recommended)', 'small · 466 MB · paling tepat, perlahan': 'small · 466 MB · most accurate, slow',
    'Model transkrip': 'Transcript model', 'Muat turun model ini': 'Download this model', 'Padam model ini': 'Delete this model', 'Muat turun sekali dengan WiFi. Selepas itu transkrip berjalan 100% offline dalam phone.': 'Download once over WiFi. After that, transcripts run 100% offline on the phone.',
    'Bahasa mesyuarat': 'Meeting language', 'Auto (BM + English bercampur)': 'Auto (mixed Malay + English)', 'Kemas transkrip selepas mesyuarat (lebih tepat, guna bateri)': 'Polish the transcript after the meeting (more accurate, uses battery)',
    'Hantar ke Hub PC bila bersambung (simpan di PC + minit mesyuarat)': 'Send to the PC Hub when connected (save on PC + meeting minutes)',
    /* --- setup --- */
    'Saya robot companion awak. Mari kita kenal dulu.': 'I am your companion robot. Let us get to know each other.', 'Nama saya (awak panggil nama ni untuk sembang)': 'My name (call this name to chat)',
    'Pilih rupa saya': 'Choose my look', 'Boleh tukar bila-bila masa, atau suruh saya: "tukar gaya HUD".': 'You can change it anytime, or tell me: "change style to HUD".', 'Bagi saya otak': 'Give me a brain',
    'Kunci Gemini percuma diperlukan untuk Mod Live dan sembang. Groq ialah backup bila Gemini capai had.': 'A free Gemini key is needed for Live mode and chat. Groq is a backup when Gemini hits its limit.', 'Kunci Gemini': 'Gemini key', 'Buka': 'Open',
    '› Create API key › salin dan tampal di sini.': '› Create API key › copy and paste it here.', 'Kunci Groq (pilihan)': 'Groq key (optional)', 'Awak tinggal di mana?': 'Where do you live?', 'Untuk cuaca dan waktu solat ikut zon JAKIM.': 'For weather and JAKIM prayer times.',
    'Bandar atau daerah': 'City or district', 'Sambung dengan PC?': 'Connect to a PC?', 'Hub PC bagi saya kuasa tambahan: kawal PC, stream deck, Claude melalui pelan Pro, transkrip mesyuarat. Boleh buat kemudian di Settings.': 'The PC Hub gives me extra powers: PC control, stream deck, Claude via your Pro plan, meeting transcripts. You can do this later in Settings.',
    'Muka desktop sudah bersambung terus ke Hub PC ini ✓': 'The desktop face is already connected to this PC Hub ✓', 'Dah dipair ✓ (imbas semula)': 'Paired ✓ (scan again)', 'Imbas QR di Lekir Hub': 'Scan the QR in Lekir Hub', 'Sambungan PC perlukan APK Lekir.': 'PC connection needs the Lekir APK.',
    'Kebenaran': 'Permissions', 'Saya perlukan mikrofon (dengar awak) dan kamera (nampak awak, isyarat tangan, "ini apa?").': 'I need the microphone (to hear you) and camera (to see you, hand gestures, "what is this?").', 'Benarkan mikrofon & kamera': 'Allow microphone & camera',
    'Untuk Huawei P30, benarkan juga saya jalan di belakang supaya alarm dan wake word tak dimatikan.': 'On a Huawei P30, also allow me to run in the background so alarms and the wake word are not killed.', 'Setting bateri': 'Battery settings', 'Siap!': 'All set!',
    'Mula': 'Start', 'Seterusnya': 'Next',
    /* --- tasks / pengumuman --- */
    'Peringatan Lekir': 'Lekir reminder', 'Timer Lekir': 'Lekir timer', 'Alarm Lekir': 'Lekir alarm', 'Masa tak faham atau dah lepas': 'Time not understood or already passed', 'Pomodoro dihentikan': 'Pomodoro stopped',
    'Jumaat': 'Jumaat', 'Cerah': 'Clear', 'Cerah berawan': 'Partly cloudy', 'Mendung': 'Overcast', 'Berkabus': 'Foggy', 'Gerimis': 'Drizzle', 'Hujan': 'Rain', 'Salji': 'Snow', 'Hujan lebat': 'Heavy rain', 'Ribut petir': 'Thunderstorm',
    'Macam mana rupa baru saya?': 'How do I look now?', 'Saya belum ada kunci AI. Buka Settings, masukkan kunci Gemini percuma dulu ya.': 'I do not have an AI key yet. Open Settings and add a free Gemini key first.',
    'Kunci AI ditolak. Semak semula kunci dalam Settings.': 'The AI key was rejected. Check it in Settings.', 'Had percuma AI dah habis buat masa ni. Cuba lagi sekejap.': 'The free AI quota is used up for now. Try again shortly.', 'Kredit Claude dah habis.': 'Claude credit has run out.',
    'Tiada internet. Saya masih boleh buat jam, timer, reminder, waktu solat dan jawapan offline.': 'No internet. I can still do the clock, timers, reminders, prayer times and offline answers.', 'Alamak, otak saya tersangkut sekejap. Cuba lagi?': 'Oops, my brain got stuck for a moment. Try again?',
    'Disimpan secara rahsia dalam phone ini. Ia tak akan dihantar ke mana-mana AI.': 'Saved secretly on this phone. It will never be sent to any AI.',
    /* --- mesej dari Hub PC --- */
    'Minit mesyuarat siap dan disimpan di PC.': 'Meeting minutes are ready and saved on the PC.', 'Whisper belum dipasang di PC. Audio tetap disimpan; transkrip boleh dibuat kemudian dari panel Hub.': 'Whisper is not installed on the PC yet. The audio is still saved; you can transcribe it later from the Hub panel.',
    'Claude Code perlukan perhatian awak.': 'Claude Code needs your attention.', 'Claude sedang buat…': 'Claude is working on it…', 'Claude Code belum log masuk. Di PC buka terminal, taip "claude" dan log masuk dengan akaun Claude Pro.': 'Claude Code is not logged in. On the PC open a terminal, type "claude" and sign in with your Claude Pro account.',
    'Had penggunaan Claude Pro dah sampai. Cuba lagi nanti.': 'The Claude Pro usage limit has been reached. Try again later.', 'Tidak dibenarkan di PC': 'Not allowed on the PC', 'PC tidak menjawab': 'The PC did not respond',
    'Emel belum disediakan. Di panel Hub › Tetapan, isi alamat Gmail dan kata laluan app.': 'Email is not set up. In the Hub panel › Settings, enter your Gmail address and app password.',
    'Bunyi PC disenyapkan': 'PC sound muted', 'Bunyi PC dibuka': 'PC sound on', 'Mic PC ditutup': 'PC mic muted', 'Mic PC dibuka': 'PC mic on', 'PC dikunci': 'PC locked', 'Laman dibuka': 'Page opened', 'Folder dibuka': 'Folder opened', 'Ditaip': 'Typed',
    'Rakaman OBS bermula': 'OBS recording started', 'Rakaman OBS dihentikan': 'OBS recording stopped', 'Live OBS bermula': 'OBS stream started', 'Live OBS dihentikan': 'OBS stream stopped', 'Mic OBS disenyapkan': 'OBS mic muted', 'Mic OBS dibuka': 'OBS mic on',
    'Tutup PC dibatalkan': 'PC shutdown cancelled', 'PC akan ditutup dalam 30 saat': 'The PC will shut down in 30 seconds', 'PC akan restart dalam 30 saat': 'The PC will restart in 30 seconds'
  };

  /* corak untuk teks yang ada nilai di dalamnya: [regex BM, ganti English] */
  const P = [
    [/^Siap\. Waktu solat rasmi JAKIM zon (\w+) untuk bulan ini( dan bulan depan)? dah disimpan dalam phone\.$/, (m, z, n) => `Done. Official JAKIM prayer times for zone ${z} for this month${n ? ' and next month' : ''} are saved on the phone.`],
    [/^Automatik ikut bandar(.*)$/, (m, z) => `Automatic from city${z}`],
    [/^Pusing ke (kanan|kiri) (\d+)°$/, (m, d, n) => `Turn ${d === 'kanan' ? 'right' : 'left'} ${n}°`],
    [/^(Utara|Timur Laut|Timur|Tenggara|Selatan|Barat Daya|Barat|Barat Laut) · ([\d,.]+) km ke Kaabah$/, (m, d, k) => `${({ 'Utara': 'North', 'Timur Laut': 'Northeast', 'Timur': 'East', 'Tenggara': 'Southeast', 'Selatan': 'South', 'Barat Daya': 'Southwest', 'Barat': 'West', 'Barat Laut': 'Northwest' })[d]} · ${k} km to the Kaaba`],
    [/^Arah kiblat(?: dari (.+?))?: (\d+) darjah dari utara, ke arah (.+)\. Jarak ke Kaabah ([\d,.]+) kilometer\.$/, (m, p, d, dir, k) => `The qibla${p ? ' from ' + p : ''} is ${d} degrees from north, towards the ${({ 'Utara': 'north', 'Timur Laut': 'northeast', 'Timur': 'east', 'Tenggara': 'southeast', 'Selatan': 'south', 'Barat Daya': 'southwest', 'Barat': 'west', 'Barat Laut': 'northwest' })[dir] || dir}. The Kaaba is ${k} kilometres away.`],
    [/^Memuat suara offline (.+)…$/, (m, v) => `Loading offline voice ${v.replace('Bahasa Melayu', 'Malay').replace('lelaki', 'male').replace('perempuan', 'female')}…`],
    [/^Suara offline (.+) sedia$/, (m, v) => `Offline voice ${v.replace('Bahasa Melayu', 'Malay').replace('lelaki', 'male').replace('perempuan', 'female')} ready`],
    [/^sebut "(.+), pukul berapa sekarang\?"$/, (m, n) => `say "${n}, what time is it?"`],
    [/^Nama "(.+)" dikesan ✓$/, (m, n) => `Name "${n}" detected ✓`], [/^Nama "(.+)" TIDAK dikesan dalam ayat ini\.$/, (m, n) => `Name "${n}" was NOT detected in this sentence.`],
    [/^Ya, dah bersambung dengan Hub PC (.+)\.$/, 'Yes, connected to the PC Hub $1.'],
    [/^Gemini jawab dalam (.+)$/, (m, v) => `Gemini answered in ${v}`], [/^Live sedia \((.+)\)$/, (m, v) => `Live ready (${v})`],
    [/^Internet perlahan: (\d+) KB audio belum dihantar$/, (m, v) => `Slow internet: ${v} KB of audio not sent yet`], [/^Menjalankan (.+)…$/, (m, v) => `Running ${v}…`],
    [/^(.+) · lelaki British, tenang & formal$/, (m, n) => `${n} · British male, calm & formal`],
    [/^(.+) · perempuan, tegas & cekap$/, (m, n) => `${n} · female, firm & efficient`],
    [/^Mod Live guna suara (.+?)\. Mod biasa guna suara offline (.+?) \+ Bahasa Melayu\.$/, (m, a, b) => `Live mode uses the voice ${a.replace('dengan loghat British', 'with a British accent').replace(', tegas', ', firm')}. Classic mode uses the offline ${b.replace('English British lelaki', 'British English male').replace('English British perempuan', 'British English female')} voice + Malay.`],
    [/^Hai! Saya (.+)\.$/, 'Hi! I am $1.'],
    [/^Muat turun model gagal: (.+)$/, 'Model download failed: $1'],
    [/^(.+) ayat$/, '$1 lines'],
    [/^([✓○]) tiny · ([✓○]) base · ([✓○]) small(?: · memuat turun (\S+)(?: (\d+%))?\s*)?$/, (m, a, b, c, d, p) => `${a} tiny · ${b} base · ${c} small${d ? ` · downloading ${d} ${p || ''}` : ''}`],
    [/^Panggil "(.+)" bila-bila masa\. Tekan skrin untuk butang, tahan lama untuk menu\. Tapak tangan ke kamera untuk panggil saya\.$/, 'Say "$1" anytime. Tap the screen for buttons, long-press for the menu. Show your palm to the camera to call me.'],
    [/^Hai(?: (.+?))?! (.+) dah bangun\.$/, (m, n, b) => `Hi${n ? ' ' + n : ''}! ${b} is awake.`],
    [/^Assalamualaikum(?: (.+?))?! Apa kita nak buat hari ni\?$/, (m, n) => `Assalamualaikum${n ? ' ' + n : ''}! What shall we do today?`],
    [/^Peringatan(?: ([^:]+))?: (.+)$/, (m, n, t) => `Reminder${n ? ' for ' + n : ''}: ${t}`],
    [/^(\d+) minit lagi masuk waktu (.+)\.$/, '$1 minutes until $2.'],
    [/^Dah masuk waktu (.+)\.$/, 'It is time for $1.'],
    [/^Bagus! Rehat (\d+) minit\.$/, 'Nice! Take a $1 minute break.'],
    [/^Rehat dah habis\. Fokus semula, pusingan (\d+)\.$/, 'Break is over. Focus again, round $1.'],
    [/^Eh, (.+) bukan kerja! Fokus dulu ya\.$/, 'Hey, $1 is not work! Focus first.'],
    [/^Peringatan dari PC: (.+) \((.+)\)$/, 'Reminder from your PC: $1 ($2)'],
    [/^Mod Live · bercakap$/, 'Live · speaking'], [/^Mod Live · berfikir$/, 'Live · thinking'], [/^Mod Live · menyambung$/, 'Live · connecting'], [/^Mod Live · mendengar$/, 'Live · listening'],
    [/^Panggil “(.+)”$/, 'Say “$1”'],
    [/^Tekan untuk bangunkan (.+)$/, 'Tap to wake $1'], [/^Taip mesej untuk (.+)\.\.\.$/, 'Type a message for $1...'],
    [/^(.+) dalam (\d+ j(?: \d+ min)?|\d+ min)$/, (m, a, d) => `${a} in ${d.replace(/ j\b/, ' h')}`],
    [/^(.+)°C · (.+) · hujan (\d+)% · (.*)$/, (m, t, d, r, p) => `${t}°C · ${D[d] || d} · rain ${r}% · ${p}`],
    [/^(Fokus|Rehat) · pusingan (\d+)\/(\d+)$/, (m, a, r, n) => `${a === 'Fokus' ? 'Focus' : 'Break'} · round ${r}/${n}`],
    [/^Atau cakap: “(.+)”$/, 'Or say: “$1”'],
    [/^Sekarang pukul (.+)\.$/, 'It is $1.'],
    [/^Hari ini (.+)\.$/, 'Today is $1.'],
    [/^Waktu solat hari ini: (.+?)\.(?: Seterusnya (.+), dalam (.+)\.)?$/, (m, s, n, d) => `Prayer times today: ${s}.${n ? ` Next is ${n}, in ${d.replace(' j ', ' h ')}.` : ''}`],
    [/^(.+) hari ini pukul (.+)\.$/, '$1 today at $2.'],
    [/^Beres! Timer (.+) (saat|minit) bermula\.$/, (m, n, u) => `Done! ${n} ${u === 'saat' ? 'second' : 'minute'} timer started.`],
    [/^Okay, saya ingatkan awak (.+) dalam (\d+) (jam|minit)\.$/, (m, t, n, u) => `Okay, I will remind you to ${t} in ${n} ${u === 'jam' ? 'hours' : 'minutes'}.`],
    [/^Beres! Saya ingatkan (.+) pukul (.+)\.$/, 'Done! I will remind you about $1 at $2.'],
    [/^Alarm pukul (.+) dah set\.$/, 'Alarm set for $1.'],
    [/^Okay, dah batal(?: (\d+))?\.$/, (m, n) => `Okay, cancelled${n ? ' ' + n : ''}.`],
    [/^Buka (.+)\.$/, 'Opening $1.'],
    [/^Yang saya ingat: (.+)\.$/, 'What I remember: $1.'],
    [/^Pomodoro mula: (\d+) minit fokus$/, 'Pomodoro started: $1 minutes of focus'],
    [/^Selamat (pagi|tengah hari|petang|malam)(?: (.+?))?!$/, (m, g, n) => `Good ${({ pagi: 'morning', 'tengah hari': 'afternoon', petang: 'afternoon', malam: 'evening' })[g]}${n ? ' ' + n : ''}!`],
    [/^Cuaca sekarang (.+)\.$/, 'Weather now: $1.'],
    [/^Solat seterusnya (.+) pukul (.+)\.$/, 'Next prayer: $1 at $2.'],
    [/^Hari ni ada (\d+) peringatan:$/, 'You have $1 reminders today:'],
    [/^(.+) pukul (\d{1,2}[:.]\d{2})$/, '$1 at $2'],
    [/^Menyambung ke (.+?)…?$/, 'Connecting to $1…'],
    [/^Siap: (.+)$/, 'Done: $1'],
    [/^(Tutup|Restart) PC sekarang\?$/, (m, a) => `${a === 'Tutup' ? 'Shut down' : 'Restart'} the PC now?`],
    [/^Hantar emel kepada (\S+)\?/, (m, to) => m.replace(/^Hantar emel kepada (\S+)\?/, `Send email to ${to}?`).replace(/\nSubjek: /, '\nSubject: ')],
    [/^Claude Code sedang ubah (.+)…$/, 'Claude Code is changing $1…'],
    [/^Claude Code siap ubah ([^:]+):/, (m, a) => m.replace(/^Claude Code siap ubah ([^:]+):/, `Claude Code finished changing ${a}:`).replace(/Push ke GitHub sekarang\?$/, 'Push to GitHub now?')],
    [/^Butang tidak dijumpai\. Ada: (.+)$/, 'Button not found. Available: $1'],
    [/^Transkrip "(.+)" siap dan disimpan di PC\.$/, 'Transcript "$1" is ready and saved on the PC.'],
    [/^Rakaman "(.+)" disimpan di PC\.$/, 'Recording "$1" saved on the PC.'],
    [/^Claude Code dah siap(?: dengan (.+))?\.$/, (m, p) => `Claude Code has finished${p ? ' with ' + p : ''}.`],
    [/^Kebenaran "(.+)" dimatikan di Hub(?: PC)?$/, 'Permission "$1" is turned off in the PC Hub'],
    [/^Volume (\d+)%$/, 'Volume $1%'],
    [/^Tangkapan skrin disimpan: (.+)$/, 'Screenshot saved: $1'],
    [/^Membuka (.+)$/, 'Opening $1'],
    [/^Emel dihantar kepada (.+)$/, 'Email sent to $1'],
    [/^Dijadualkan: (.+)$/, 'Scheduled: $1'],
    [/^Dah push ke GitHub \((.+)\)\. GitHub Pages akan kemas kini dalam 1-2 minit\.$/, 'Pushed to GitHub ($1). GitHub Pages will update in 1-2 minutes.']
  ];

  const ORIG = '__lkOrig';
  function t(s) {
    if (L.S.uiLang !== 'en' || s == null) return s;
    const str = String(s), core = str.trim();
    if (!core) return str;
    let out = D[core];
    if (out == null) {
      for (const [re, rep] of P) { if (re.test(core)) { out = core.replace(re, rep); break; } }
    }
    if (out == null) return str;
    return str.replace(core, out);
  }

  function trNode(n) {
    if (n.nodeType === 3) {
      const p = n.parentNode; if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || (p.closest && p.closest('[data-noi18n],#lkSplash,#bubble'))) return;
      const src = n[ORIG] != null && t(n[ORIG]) === n.data ? n[ORIG] : n.data;
      const out = t(src);
      if (out !== n.data) { n[ORIG] = src; n.data = out; }
    } else if (n.nodeType === 1) {
      for (const a of ['placeholder', 'title', 'aria-label']) {
        const v = n.getAttribute && n.getAttribute(a);
        if (v) { const o = t(v); if (o !== v) { n[ORIG + a] = v; n.setAttribute(a, o); } }
      }
    }
  }
  function walk(root) {
    if (!root) return;
    trNode(root);
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = it.nextNode())) trNode(n);
  }
  function restore() {
    const it = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = it.nextNode())) {
      if (n.nodeType === 3 && n[ORIG] != null) { n.data = n[ORIG]; n[ORIG] = null; }
      if (n.nodeType === 1) for (const a of ['placeholder', 'title', 'aria-label']) if (n[ORIG + a]) { n.setAttribute(a, n[ORIG + a]); n[ORIG + a] = null; }
    }
  }
  let mo = null;
  function observe() {
    if (mo) return;
    mo = new MutationObserver(list => {
      if (L.S.uiLang !== 'en') return;
      for (const m of list) {
        if (m.type === 'characterData') trNode(m.target);
        else if (m.type === 'attributes') trNode(m.target);
        else m.addedNodes.forEach(walk);
      }
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  }

  /* teka bahasa teks (untuk suara TTS): 'en' atau 'ms' */
  const EN_W = new Set(['all', 'online', 'system', 'systems', 'operational', 'ready', 'the', 'is', 'are', 'you', 'your', 'i', 'it', 'to', 'and', 'of', 'in', 'for', 'with', 'that', 'this', 'what', 'have', 'will', 'can', 'my', 'we', 'be', 'was', 'not', 'at', 'on', 'do', 'good', 'time', 'now', 'today', 'please', 'okay']);
  const MS_W = new Set(['saya', 'awak', 'kau', 'dan', 'yang', 'ini', 'itu', 'untuk', 'dengan', 'tak', 'nak', 'dah', 'ada', 'boleh', 'apa', 'hari', 'kita', 'ke', 'di', 'pukul', 'sekarang', 'lagi', 'ya', 'je', 'la', 'pun', 'dalam', 'akan', 'sudah', 'tidak', 'mahu', 'jangan', 'selamat', 'waktu', 'minit']);
  function guess(text) {
    let en = 0, ms = 0;
    String(text || '').toLowerCase().replace(/[^a-z' ]+/g, ' ').split(' ').forEach(w => { if (EN_W.has(w)) en++; if (MS_W.has(w)) ms++; });
    return en >= 2 && en > ms * 1.5 ? 'en' : 'ms';
  }

  L.i18n = {
    t, dict: D, patterns: P, guess,
    lang: () => L.S.uiLang,
    set(lang) {
      L.S.uiLang = lang === 'en' ? 'en' : 'ms'; L.save();
      document.documentElement.lang = L.S.uiLang;
      if (L.S.uiLang === 'en') walk(document.body); else restore();
      L.emit && L.emit('lang', L.S.uiLang);
    }
  };
  L.t = t;
  document.documentElement.lang = L.S.uiLang;
  const boot = () => { observe(); if (L.S.uiLang === 'en') walk(document.body); };
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
