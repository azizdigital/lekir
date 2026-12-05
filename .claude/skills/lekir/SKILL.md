---
name: lekir
description: Use Lekir, the owner's companion robot on their Android phone, from Claude Code. Use when the owner asks to be told, reminded or alerted through Lekir, or when a long task finishes and they are away from the screen.
---

# Lekir dari Claude Code

Lekir ialah robot teman pemilik di phone Android, bersambung ke Lekir Hub di PC ini. Pelayan MCP `lekir` memberi alat berikut:

| Alat | Guna bila |
|---|---|
| `lekir_say` | Pemilik minta "beritahu saya melalui Lekir", atau mesej pendek mesra (1-2 ayat, BM santai) |
| `lekir_alert` | Kerja panjang siap atau gagal: build, ujian, deploy, transkrip |
| `lekir_remind` | "Ingatkan saya ... dalam 20 minit / pukul 3 petang" (Lekir set peringatan sebenar di phone) |
| `lekir_emotion` | Reaksi kecil pada muka Lekir (contoh `excited` bila ujian lulus) |
| `lekir_status` | Semak sama ada phone bersambung, status PC, lagu yang dimainkan |

## Garis panduan
- Tulis dalam bahasa pemilik (biasanya BM bercampur English), pendek dan mesra; Lekir akan menyebutnya dengan kuat.
- Jangan hantar rahsia, kunci API, kata laluan atau kod panjang melalui Lekir.
- Jangan spam: satu `lekir_alert` setiap kerja yang siap sudah cukup. Hook Lekir sudah memberitahu bila Claude Code berhenti, jadi guna `lekir_alert` hanya untuk maklumat tambahan (contoh "12 ujian lulus, 1 gagal di oceanwatch").
- Masa untuk `lekir_remind`: `in_minutes`, atau `at` sebagai `HH:MM` / `YYYY-MM-DD HH:MM` (waktu Malaysia).
- Jika alat gagal dengan "Lekir Hub tidak berjalan", beritahu pemilik untuk buka Lekir Hub; jangan cuba lagi berulang kali.
