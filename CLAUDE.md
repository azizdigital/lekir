# Lekir · nota untuk Claude Code

Pemilik: azizdigital (Malaysia, BM + English). Jawab dalam Bahasa Melayu santai kecuali diminta lain.

## Struktur
- `app/` — Lekir web (vanilla JS, tiada build). Ruang nama global `window.L`. Urutan muat dalam `app/index.html`: build → splash → apps-data → core → i18n → face → sound → speech → tasks → offline-qa → qa/* → prayer → link → camera → tools → brain → live → deck → meeting → translate → ui → settings → audiotest → app.
- `android/` — WebView memuat `app/` (disalin oleh tugas Gradle `copyWebApp`). Jambatan JS: `AndroidBridge` (Bridge.java), panggilan balik melalui `window.LekirNative.*`.
- `hub/` — Electron. `src/server.js` (wss + API tempatan), `src/pc.js` + `src/ps/*.ps1` (kawalan Windows), `src/claude.js`, `src/whisper.js`, `ui/panel.*`, `mcp/lekir-mcp.js`.
- Protokol: `docs/PROTOCOL.md`. Kemas kini dokumen ini bila menambah mesej.
- Transkrip offline di phone: `android/app/src/main/cpp/` (lekir_whisper.c + whisper.cpp v1.9.5 diklon oleh CI, tidak dicommit), `WhisperEngine.java`, `MeetingStore.java`, `app/js/meeting.js`. OpenMP mesti kekal hidup (tanpanya ~45x lebih perlahan). Ujian JNI hos: `.github/workflows/whisper-jni.yml`.
- Suara offline: `VoiceEngine.java` + `MalayText.java` + kelas `com.k2fsa.sherpa.onnx.*` (salinan Tts.kt v1.13.8: nama medan mesti sama dengan JNI). Model dibungkus oleh CI (`scripts/tts/fetch-voices.sh`, tidak dicommit). Ujian: `.github/workflows/tts-test.yml`. Jangan naik ke sherpa-onnx v2 tanpa uji: v2 buang espeak (Piper perlukan lexicon).
- Earbud Bluetooth: `AudioRoute.java` (saluran SCO bila earbud bersambung + MediaSession untuk tap earbud → `LekirNative.onEarbud`; `onAudioRoute` untuk status). Suara Lekir ikut `AudioRoute.voiceToEarbud` (usage panggilan). Kebenaran BLUETOOTH/BLUETOOTH_CONNECT wajib: tanpanya WebView paksa speaker phone dalam Mod Live.
- Mod Live (`live.js`): mic diturunkan ke 16 kHz dengan penapis FIR (`L.Down16k`); jangan buang penapis (tanpanya Gemini salah dengar bahasa). Model 2.5 native audio: `thinkingBudget: 0` wajib (lalai berfikir = lambat 5–11 s). Arahan bahasa ketat (`LANG_RULE`).
- Ujian suara & bunyi di Settings: `app/js/audiotest.js` (speaker/earbud, rakam + main balik 16 kHz, Google STT, Gemini transkrip).
- Wake word offline: `WakeSpotter.java` + kelas `com.k2fsa.sherpa.onnx.KeywordSpotter*`/`Online*` (salinan KeywordSpotter.kt v1.13.8). Model gigaspeech KWS 3.3M dibungkus oleh `scripts/kws/fetch-kws.sh`; sebutan dalam `scripts/kws/keywords.txt` & `probe.txt` (token BPE model itu). `L.stt.wakeEngine()` pilih offline/Google; "Ajar sebutan" di Settings simpan `wakeExtra`. Ujian: `.github/workflows/kws-test.yml`. Mic KWS mesti dilepaskan (`stopListening` join) sebelum Live/Google guna mic.
- Ketahanan: pengawal mod dalam `app.js` (listen/think/talk tersangkut), `sound.stopAudio` sentiasa panggil onEnd (jeda azan dilepaskan), `CrashSaver.java` + `window.onerror` ke log diagnostik, `SpeechHelper.restoreVolume` pulihkan bunyi jika app mati semasa senyap.
- Persona (`L.persona` dalam `speech.js`) ialah gaya asli. Jangan tiru suara/watak sebenar (pelakon, watak filem).

## Peraturan
- Jangan commit rahsia: keystore, `.env`, kunci API, `config.json` hub. Keystore dalam repo hanya versi disulitkan (`android/signing/lekir.jks.enc`).
- Tindakan berisiko (tutup PC, emel, push, taip) mesti ada pengesahan pemilik.
- Hub hanya terima sambungan dari hotspot PC, USB, atau WiFi dipercayai. Jangan longgarkan semakan `net.allowed`.
- Fakta ingatan `secret: true` tidak boleh dihantar ke mana-mana AI (`L.tasks.promptFacts()` sudah menapis).
- Teks UI ditulis dalam Bahasa Melayu. Setiap teks baharu perlu terjemahan English dalam `app/js/i18n.js` (phone) atau `hub/ui/panel-i18n.js` (panel Hub).
- Bank jawapan offline: `app/js/qa/*.js` (250 entri). Hanya fakta yang jarang berubah; jangan tambah perkara semasa (harga, pemimpin semasa, berita).
- Teks yang digabung dengan nilai (contoh `'Saya: ' + x`) tak dapat diterjemah: panggil `L.t()` pada bahagian tetap sahaja, atau tambah corak dalam senarai regex `i18n.js`. Kunci kamus tidak boleh berakhir dengan ruang (`t()` memangkas).
- Tarikh harian guna `L.localDay()` (bukan `toISOString()`, iaitu UTC). Rakaman mesyuarat di phone dipadam hanya selepas `recSaved` dengan `complete` dan `seconds` sepadan.
- Langkah CI yang guna paip dengan `grep`: tetapkan `shell: bash` (pipefail) dan elak `grep -q` (SIGPIPE).

## Uji
- Hub: `cd hub && ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm ci && npm test`
- APK: dibina oleh `.github/workflows/android.yml` (tidak boleh dibina tanpa Android SDK). Semak hasil dengan `gh run list`.
- App web: buka `app/index.html?autostart` melalui pelayan statik (contoh `npx serve app`).

## Alat Lekir dalam Claude Code
Jika MCP `lekir` dipasang (`npm run setup-claude` dalam `hub/`), gunakan `lekir_alert` bila kerja panjang siap dan `lekir_remind` bila pemilik minta peringatan.
