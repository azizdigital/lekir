# Masalah biasa

## Phone

**Lekir tak dengar "Lekir" / wake word berhenti.** Huawei: Settings › Battery › App launch › Lekir › Manage manually (hidupkan semua). Pastikan Lekir ada kebenaran mikrofon. Mod mikrofon boleh ditukar ke *Tekan untuk cakap sahaja* di Settings › Suara & Mod Live.

**Bunyi "tit" setiap kali Lekir mula dengar.** Lekir senyapkan bunyi itu secara automatik dalam mod wake word. Jika masih ada, Google app › Settings › Voice › matikan bunyi.

**Mod Live: "kunci salah" / "kuota habis".** Semak kunci Gemini di aistudio.google.com. Kuota percuma ada had harian; Lekir akan guna mod klasik sementara.

**Suara Lekir pelik / bahasa Inggeris.** Pasang Speech Services by Google dan muat turun suara Melayu atau Indonesia. Settings › Suara & Mod Live › pilih suara.

**Alarm tak berbunyi bila skrin tutup.** Benarkan *Alarms & reminders* untuk Lekir (Android 12+) dan matikan pengoptimuman bateri.

**Tak boleh pasang APK baharu ("app not installed").** APK lama ditandatangani dengan kunci lain. Buang Lekir lama dulu (ingatan dalam phone akan hilang; ingatan dikongsi di Hub kekal).

## Sambungan PC

**Phone tak boleh sambung ke Hub.**
1. Panel Hub › Utama: semakan "Rangkaian selamat" mesti ✓. Di kafe, guna hotspot PC.
2. Phone dan PC dalam rangkaian yang sama (hotspot PC atau WiFi dipercayai).
3. Windows Firewall: kali pertama Hub dibuka, Windows tanya; pilih *Private networks* dan benarkan. Jika terlepas: Windows Security › Firewall › Allow an app › Electron / Lekir Hub.
4. Imbas QR baharu (Pair phone › Muat semula QR).

**"Sijil PC tak sepadan".** Sijil hub dijana semula atau phone dipair dengan PC lain. Imbas QR semula.

**Port 8787 sedang digunakan.** Lekir Hub mungkin sudah berjalan (lihat tray). Atau ubah `port` dalam `%APPDATA%\LekirHub\config.json`.

**USB.** Pasang [Android platform-tools](https://developer.android.com/tools/releases/platform-tools), hidupkan USB debugging, kemudian `adb reverse tcp:8787 tcp:8787`. Ulang setiap kali kabel dicabut.

## Hub PC

**Kawalan PC tak jalan.** PowerShell mungkin disekat oleh antivirus. Panel › Log akan tunjuk ralat `[agent]`. Hub guna `powershell.exe -ExecutionPolicy Bypass` untuk skripnya sahaja.

**Claude Code "belum log masuk".** Buka PowerShell, taip `claude`, log masuk dengan akaun Claude Pro, kemudian Panel › Claude Code › Semak semula.

**Push ke GitHub gagal.** Pasang Git for Windows (termasuk Git Credential Manager), kemudian dalam PowerShell: `git config --global user.name "Nama"`, `git config --global user.email "emel@contoh.com"`, dan cuba `git push` sekali di mana-mana repo untuk log masuk.

**Whisper perlahan.** Tukar model ke `base` atau `tiny` di Panel › Mesyuarat. Transkrip tetap disimpan walaupun lambat; ia akan siap selepas mesyuarat tamat.

**Transkrip di phone lambat atau phone panas.** Di Lekir › Tetapan › Transkrip mesyuarat offline, tukar ke `tiny`, atau matikan *Kemas transkrip selepas mesyuarat*. Audio tetap dirakam dan boleh ditranskrip di PC kemudian.

**"Cip phone ini tidak menyokong transkrip offline".** Phone bukan arm64 atau tiada ARMv8.2 fp16/dotprod. Lekir tetap merakam; transkrip dibuat di PC bila bersambung.

**Mesyuarat tidak dihantar ke PC.** Pastikan phone bersambung ke Hub (ikon hijau). Senarai di skrin Mesyuarat menunjukkan *Menunggu PC* / *Menghantar ke PC %* / *Disimpan di PC ✓*. Jika sambungan putus semasa menghantar, ia bermula semula secara automatik. Audio di phone hanya dipadam selepas PC sahkan fail disimpan.

**Model gagal dimuat turun.** Perlu internet (huggingface.co). Ruang kosong sekurang-kurangnya 300 MB untuk `base`.

**Emel gagal.** Gmail perlukan *kata laluan app* (bukan kata laluan biasa) dan 2-Step Verification. Panel › Tetapan › Uji Gmail.

**OBS tak bersambung.** OBS › Tools › WebSocket Server Settings › Enable WebSocket server. Port asal 4455.

## Data

- Phone: tetapan, ingatan dan sejarah sembang disimpan dalam app sahaja (Settings › Data › Padam sejarah sembang; ingatan boleh dilihat dan dipadam di skrin Ingatan).
- PC: `%APPDATA%\LekirHub` (tetapan, sijil, token, salinan repo, whisper) dan `Documents\Lekir` (mesyuarat, tangkapan skrin dalam `Pictures\Lekir`).
