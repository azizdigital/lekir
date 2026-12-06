# Protokol Lekir ⇄ Hub

## Sambungan

- Alamat: `wss://<ip>:8787/link?token=<token>&device=<deviceId>` (header `x-lekir-device`: nama phone).
- TLS dengan sijil sendiri hub (EC P-256, 10 tahun). Phone pin SHA-256 sijil (DER, hex huruf kecil) dari QR.
- Hub semak: token (perbandingan masa-tetap), peranti tidak disekat, dan alamat phone:
  - `127.0.0.1` → USB (`adb reverse`), jika `allowUsb`
  - `192.168.137.x` → hotspot Windows, jika `allowHotspot`
  - selain itu → hanya jika SSID PC semasa ada dalam `trustedWifi` **dan** alamat dalam subnet WiFi itu
- Setiap 15 s hub semak semula; phone WiFi diputuskan jika PC bertukar ke WiFi tidak dipercayai.

### QR

`lekir://pair?d=<base64url(JSON)>`

```json
{ "v": 1, "n": "NAMA-PC", "u": ["wss://192.168.137.1:8787/link", "wss://127.0.0.1:8787/link"], "f": "<sha256 hex>", "k": "<token>" }
```

## Mesej (JSON, medan `t`)

Permintaan dengan `reqId` dibalas dengan `{t:'reply', reqId, ok, text?, error?, ...}`.

### Phone → Hub

| t | Medan | Balasan |
|---|---|---|
| `hello` | `device{id,name,platform,look}`, `version` | `welcome` |
| `memory` | `op:'set'`, `facts[]` | `memory` (replace) kepada semua |
| `pc` | `cmd`, `arg` | `text` |
| `deck` | `id` | `text` |
| `claude` | `system`, `prompt`, `image?` (base64 jpeg) | `text` |
| `search` | `q` | `results[{title,snippet,url}]` |
| `email` | `to`, `subject`, `body` | `text` |
| `dev` | `repo`, `task` | `text`, `devId` |
| `devPush` | `repo`, `devId` | `text` |
| `job` | `op:'add'|'list'|'remove'`, `when`, `prompt`, `id` | `id`/`jobs` |
| `wake` | `ts` | `wakeGrant{ok}` (satu phone sahaja menang dalam 2.5 s) |
| `rec` | `op:'start'|'chunk'|'stop'|'abort'`, `id`, `title`, `seq`, `data` (PCM16 16 kHz mono, base64). Muat naik dari phone: `start{upload:true, startedAt}`, `stop{segments?, seconds}` (phone juga menghantar `title`/`startedAt` dalam `stop`; Hub mengabaikannya dan guna nilai dari `start`) | `transcript` (langsung), `recAck` (muat naik), `recSaved` |
| `focus` | `op:'start'|'stop'`, `minutes` | — |
| `ping` | — | `pong` |

### Hub → Phone

| t | Medan |
|---|---|
| `welcome` | `hub{name,version}`, `shared{userName,liveVoice,geminiKey?,groqKey?}`, `deck`, `apps`, `memory{facts}`, `peers`, `whisper` (true jika whisper.cpp & model sedia di PC; phone simpan sebagai `hubWhisper`), `skills[{name,description}]` |
| `stats` | `cpu`, `ram`, `battery`, `charging`, `vol`, `mic` (setiap 5 s) |
| `media` | `title`, `artist`, `status`, `app` |
| `deck` | `deck{pages[{id,name,buttons[{id,label,icon,say,state}]}]}` |
| `peers` | `count` |
| `memory` | `facts`, `replace:true` |
| `say` | `text`, `emotion` |
| `alert` | `title`, `text`, `level` |
| `emotion` | `name`, `ms` |
| `remind` | `kind`, `text`, `inMinutes?`, `at?`, `repeat?` (hanya phone utama) |
| `chat` | `text` (seolah-olah ditaip) |
| `command` | `name:'listen'|'stop'|'look'`, `look?` |
| `focus` | `op:'distracted'`, `app`, `title` |
| `typing` | `active` |
| `transcript` | `id`, `segments[{start,end,time,text}]`, `done?`, `file?` |
| `recAck` | `id`, `seq` — cebisan muat naik diterima mengikut turutan (phone hantar sehingga 6 belum diakui) |
| `recSaved` | `id`, `file`, `segments?` (jika Hub yang transkrip), `minutes`, `seconds`, `complete` (false jika cebisan hilang) — rakaman selamat di PC; phone padam audionya hanya bila `complete` dan `seconds` sepadan, jika tidak ia hantar semula |

### Mesyuarat offline di phone

Tanpa PC, phone merakam ke fail sendiri (`filesDir/meetings/<id>.pcm`) dan mentranskrip dengan whisper.cpp dalam phone (cebisan 30 s semasa mesyuarat, kemudian "kemas" penuh selepas tamat). Bila Hub bersambung semula, phone menghantar `rec abort` (buang separuh lama), `rec start {upload:true}`, cebisan dengan `seq` berturutan (dibalas `recAck`), kemudian `rec stop {segments}`. Hub menyimpan `.wav`, `.txt`, `.srt` (nama unik; `id` yang sama dihantar semula menimpa fail yang sama), membuat minit jika `whisper.summariseUploads` (lalai hidup), dan membalas `recSaved`. Jika sambungan putus, muat naik bermula semula dari awal pada sambungan seterusnya. Fail audio di phone dipadam hanya selepas `recSaved`.

## API tempatan (untuk MCP dan hook)

`POST http://127.0.0.1:8788/api/<tindakan>` dengan header `x-lekir-token` (dari `%APPDATA%\LekirHub\local-api.json`). Permintaan dengan header `Origin` (pelayar) ditolak.

Tindakan: `status`, `say {text, emotion?, all?}`, `alert {title?, text, level?}`, `emotion {name, ms?}`, `remind {text, kind?, inMinutes?|at?, repeat?}`, `chat {text}`, `command {name, look?}`.

## Ingatan dikongsi

Hub simpan senarai fakta dan "batu nisan" (fakta yang dipadam). Bila phone hantar senarai penuhnya, hub bandingkan dengan senarai terakhir yang phone itu tahu: yang hilang = dipadam (masuk batu nisan), yang baharu = ditambah (kecuali sudah dipadam dan tidak lebih baharu). Hub kemudian hantar senarai muktamad (`replace:true`) kepada semua phone.
