package my.lekir.app;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;

import org.json.JSONObject;

/**
 * Earbud / headset Bluetooth untuk Lekir.
 *
 * 1. Mic + suara di earbud: bila earbud bersambung (dan Lekir di depan), buka saluran suara Bluetooth (SCO,
 *    macam panggilan telefon). Pengecaman suara Google, Mod Live (WebView) dan suara Lekir semua guna earbud.
 *    Suara Lekir (TtsHelper / VoiceEngine) ditukar ke USAGE_VOICE_COMMUNICATION supaya ikut saluran ini.
 * 2. Tap earbud = panggil Lekir: MediaSession terima butang main/jeda/hook dari earbud, hantar ke JS
 *    (LekirNative.onEarbud). Hanya aktif bila Lekir di depan; bila ke belakang, butang kembali ke app muzik.
 *
 * Mod: "auto" (lalai) atau "off" (Lekir tidak urus earbud langsung, ikut Android).
 */
final class AudioRoute {
    /** true bila saluran suara earbud sedang aktif: TTS & VoiceEngine guna usage panggilan supaya keluar di earbud. */
    static volatile boolean voiceToEarbud = false;
    private static volatile AudioRoute instance;

    private final MainActivity act;
    private final AudioManager am;
    private final Handler h = new Handler(Looper.getMainLooper());
    private String mode;
    private boolean tapEnabled;
    private boolean fg = true, want = false, startedSco = false, modeSet = false;
    private long startAt = 0, lastTap = 0;
    private int fails = 0, drops = 0;
    private String state = "tiada";
    private MediaSession session;
    private volatile boolean dead = false;
    private int recentDrops = 0; private long dropWindow = 0;
    private final AudioDeviceCallback devCb = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] d) { if (!dead && hasSco(d)) { fails = 0; recentDrops = 0; h.postDelayed(AudioRoute.this::apply, 1200); } }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] d) { if (!dead && hasSco(d)) h.post(AudioRoute.this::apply); }
    };

    AudioRoute(MainActivity act) {
        this.act = act;
        this.am = (AudioManager) act.getSystemService(Context.AUDIO_SERVICE);
        android.content.SharedPreferences p = act.getSharedPreferences("lekir", Context.MODE_PRIVATE);
        mode = p.getString("audioRoute", "auto");
        tapEnabled = p.getBoolean("earbudTap", true);
        instance = this;
        am.registerAudioDeviceCallback(devCb, h);
        IntentFilter f = new IntentFilter(AudioManager.ACTION_SCO_AUDIO_STATE_UPDATED);
        if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(scoRx, f, Context.RECEIVER_EXPORTED); else act.registerReceiver(scoRx, f);
        setupSession();
        h.postDelayed(tick, 4000);
    }

    /* ---------------- dari JS / activity ---------------- */
    void setMode(String m) {
        mode = "off".equals(m) ? "off" : "auto";
        act.getSharedPreferences("lekir", Context.MODE_PRIVATE).edit().putString("audioRoute", mode).apply();
        fails = 0; apply();
    }
    void setTap(boolean on) {
        tapEnabled = on;
        act.getSharedPreferences("lekir", Context.MODE_PRIVATE).edit().putBoolean("earbudTap", on).apply();
        claimButtons();
    }
    void setForeground(boolean on) { if (dead) return; fg = on; fails = 0; recentDrops = 0; apply(); claimButtons(); }
    /** dipanggil bila Mod Live / rakaman tamat: WebView mungkin tutup saluran Bluetooth sendiri, jadi buka semula */
    void refresh() { fails = 0; h.postDelayed(this::apply, 600); }

    String status() {
        try {
            AudioDeviceInfo d = btDevice();
            return new JSONObject().put("mode", mode).put("tap", tapEnabled).put("earbud", d != null)
                .put("name", d == null ? "" : String.valueOf(d.getProductName())).put("active", voiceToEarbud)
                .put("state", state).put("perm", permOk()).toString();
        } catch (Exception e) { return "{}"; }
    }

    void shutdown() {
        dead = true;
        try { am.unregisterAudioDeviceCallback(devCb); } catch (Exception ignored) {}   // jika tidak, objek lama terus mengubah laluan audio selepas activity dibuka semula
        h.removeCallbacksAndMessages(null);
        want = false; stopSco();
        try { act.unregisterReceiver(scoRx); } catch (Exception ignored) {}
        if (session != null) { session.setActive(false); session.release(); session = null; }
        if (instance == this) instance = null;
    }

    /* ---------------- laluan audio ---------------- */
    private static boolean hasSco(AudioDeviceInfo[] ds) {
        for (AudioDeviceInfo d : ds) if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO) return true;
        return false;
    }
    private AudioDeviceInfo btDevice() {
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS))
            if (d.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO) return d;
        return null;
    }
    private boolean permOk() {
        return Build.VERSION.SDK_INT < 31 || act.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
    }
    private boolean inPhoneCall() { int m = am.getMode(); return m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_RINGTONE; }

    private void apply() {
        if (dead) return;
        AudioDeviceInfo d = btDevice();
        boolean w = "auto".equals(mode) && fg && d != null && permOk();
        want = w;
        if (w) startSco(d); else stopSco();
        report("apply");
    }

    private void startSco(AudioDeviceInfo d) {
        if (inPhoneCall()) { state = "panggilan telefon"; return; }   // panggilan sebenar: jangan kacau
        try {
            if (am.getMode() != AudioManager.MODE_IN_COMMUNICATION) { am.setMode(AudioManager.MODE_IN_COMMUNICATION); modeSet = true; }
            if (am.isSpeakerphoneOn()) am.setSpeakerphoneOn(false);
            if (Build.VERSION.SDK_INT >= 31) {
                AudioDeviceInfo cur = am.getCommunicationDevice();
                if (cur == null || cur.getType() != AudioDeviceInfo.TYPE_BLUETOOTH_SCO) {
                    boolean ok = am.setCommunicationDevice(d);
                    state = ok ? "aktif" : "gagal";
                    setVoice(ok);
                } else setVoice(true);
            } else {
                if (!voiceToEarbud && System.currentTimeMillis() - startAt > 6000) {
                    startAt = System.currentTimeMillis();
                    state = "menyambung";
                    am.startBluetoothSco();
                    startedSco = true;
                } else if (voiceToEarbud && !am.isBluetoothScoOn()) am.setBluetoothScoOn(true);
            }
        } catch (Exception e) { state = "ralat: " + e.getMessage(); }
    }

    private void stopSco() {
        try {
            if (Build.VERSION.SDK_INT >= 31) { if (voiceToEarbud) am.clearCommunicationDevice(); }
            else if (startedSco) { am.setBluetoothScoOn(false); am.stopBluetoothSco(); }
            startedSco = false;
            if (modeSet && am.getMode() == AudioManager.MODE_IN_COMMUNICATION && !inPhoneCall()) am.setMode(AudioManager.MODE_NORMAL);
            modeSet = false;
        } catch (Exception ignored) {}
        state = btDevice() == null ? "tiada earbud" : ("off".equals(mode) ? "dimatikan" : fg ? "sedia" : "Lekir di belakang");
        setVoice(false);
    }

    private void setVoice(boolean on) {
        if (voiceToEarbud == on) return;
        voiceToEarbud = on;
        if (on) state = "aktif";
    }

    private final BroadcastReceiver scoRx = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            int s = i.getIntExtra(AudioManager.EXTRA_SCO_AUDIO_STATE, -1);
            if (s == AudioManager.SCO_AUDIO_STATE_CONNECTED) {
                fails = 0;
                if (want) { try { am.setBluetoothScoOn(true); } catch (Exception ignored) {} setVoice(true); }
                report("sco-on");
            } else if (s == AudioManager.SCO_AUDIO_STATE_DISCONNECTED) {
                boolean was = voiceToEarbud;
                setVoice(false);
                /* earbud/sistem tutup saluran: sambung semula segera (bukan tunggu 5 s), supaya mic tak bertukar-tukar */
                if (want && !dead) {
                    fails++; drops++; startAt = 0;
                    long now = System.currentTimeMillis(); if (now - dropWindow > 120000) { dropWindow = now; recentDrops = 0; }
                    recentDrops++;
                    state = "terputus (" + drops + "x, mod " + am.getMode() + ")";
                    /* sambung semula segera, tetapi berhenti jika earbud putus terlalu kerap (6x dalam 2 minit) */
                    if (recentDrops <= 6) h.postDelayed(() -> { AudioDeviceInfo d = btDevice(); if (want && !dead && d != null && !voiceToEarbud) startSco(d); }, 400);
                    else state = "earbud tidak stabil: guna mic phone";
                }
                if (was || want) report("sco-off");
            } else if (s == AudioManager.SCO_AUDIO_STATE_ERROR) { fails++; state = "ralat Bluetooth"; report("sco-err"); }
        }
    };

    /** semak setiap 5 s: WebView / panggilan / earbud boleh tutup saluran tanpa beritahu */
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (want && !dead && fails < 6 && recentDrops <= 6) {
                AudioDeviceInfo d = btDevice();
                if (d != null) {
                    boolean modeLost = !inPhoneCall() && am.getMode() != AudioManager.MODE_IN_COMMUNICATION;
                    if (!voiceToEarbud || modeLost) startSco(d);
                }
            }
            h.postDelayed(this, fails >= 3 ? 15000 : 5000);
        }
    };

    private String lastReport = "";
    private void report(String why) {
        if (dead) return;
        String s = status();
        if (s.equals(lastReport)) return;
        lastReport = s;
        act.callJs("onAudioRoute", s, why);
    }

    /* ---------------- tap earbud ---------------- */
    private void setupSession() {
        try {
            session = new MediaSession(act, "Lekir");
            session.setCallback(new MediaSession.Callback() {
                @Override public boolean onMediaButtonEvent(Intent i) {
                    KeyEvent k = i.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
                    if (k == null || !tapEnabled) return false;
                    int c = k.getKeyCode();
                    boolean ours = c == KeyEvent.KEYCODE_HEADSETHOOK || c == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
                        || c == KeyEvent.KEYCODE_MEDIA_PLAY || c == KeyEvent.KEYCODE_MEDIA_PAUSE;
                    if (!ours) return false;
                    if (k.getAction() == KeyEvent.ACTION_DOWN) {
                        long now = System.currentTimeMillis();
                        if (now - lastTap > 700) { lastTap = now; act.callJs("onEarbud", "tap", KeyEvent.keyCodeToString(c)); }
                    }
                    return true;
                }
                @Override public void onPlay() { tapFallback("play"); }
                @Override public void onPause() { tapFallback("pause"); }
            }, h);
            session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE)
                .setState(PlaybackState.STATE_PLAYING, 0, 1f).build());
        } catch (Exception e) { session = null; }
    }
    private void tapFallback(String why) {
        if (!tapEnabled) return;
        long now = System.currentTimeMillis();
        if (now - lastTap > 700) { lastTap = now; act.callJs("onEarbud", "tap", why); }
    }

    /** Android hantar butang earbud kepada app yang terakhir memainkan media: main 0.3 s senyap supaya itu Lekir. */
    private void claimButtons() {
        if (session == null) return;
        boolean on = fg && tapEnabled;
        session.setActive(on);
        if (!on) return;
        new Thread(() -> {
            try {
                int rate = 16000, n = rate * 3 / 10;
                AudioTrack t = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_UNKNOWN).build())
                    .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setBufferSizeInBytes(n * 2).setTransferMode(AudioTrack.MODE_STATIC).build();
                t.write(new short[n], 0, n);
                t.play();
                Thread.sleep(400);
                t.stop(); t.release();
            } catch (Exception ignored) {}
        }, "lekir-claim-buttons").start();
    }
}
