package my.lekir.app;

import android.content.res.AssetManager;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.util.Log;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Suara offline Lekir dalam APK (sherpa-onnx): "ms" = Bahasa Melayu (Meta MMS), "en_male" / "en_female" = Inggeris British (Piper).
 * Model dibaca terus dari assets/voices; data sebutan espeak-ng disalin sekali ke storan app.
 */
class VoiceEngine {
    private static final String TAG = "LekirVoice";
    private static final String DATA_VER = "1";
    private final MainActivity act;
    private final AssetManager am;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();          // bercakap
    private final ExecutorService loader = Executors.newSingleThreadExecutor(r -> {      // muat model: keutamaan rendah
        Thread t = new Thread(() -> { android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_BACKGROUND); r.run(); }, "lekir-voice-load");
        t.setDaemon(true); return t;
    });
    private final Map<String, OfflineTts> loaded = new ConcurrentHashMap<>();
    private final Set<String> queued = java.util.Collections.newSetFromMap(new ConcurrentHashMap<>());
    private volatile boolean paused;      // Mod Live aktif: jangan guna CPU untuk muat model
    private volatile String wantEn = "en_male";
    private volatile Set<Character> msChars;
    private volatile int current = -1;
    private volatile boolean stop;
    private AudioTrack track;
    private int trackRate, trackUsage;
    private Boolean present;
    private String espeakDir;
    private volatile boolean dead = false;
    private final android.os.Handler main = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable preloadLater = () -> { preload("ms"); preload(wantEn); };

    VoiceEngine(MainActivity act) {
        this.act = act; this.am = act.getAssets();
        /* Jangan bebankan phone masa app baru dibuka (splash, ucapan, Mod Live): muat model di latar 20 s kemudian.
           Sebelum model sedia, Lekir guna suara Google supaya tiada kelewatan. */
        if (available()) main.postDelayed(preloadLater, 20000);
    }

    boolean available() {
        if (present == null) {
            try { String[] l = am.list("voices"); present = l != null && l.length >= 3; } catch (Exception e) { present = false; }
        }
        return present;
    }

    /** Mod Live aktif = jeda pemuatan model (CPU untuk audio Live). */
    void setPaused(boolean p) { paused = p; }

    void setEnVoice(String en) { wantEn = "en_female".equals(en) ? "en_female" : "en_male"; }

    /** muat model di latar (sekali); tunggu jika Mod Live aktif */
    void preload(String key) {
        if (dead || !available() || loaded.containsKey(key) || !queued.add(key)) return;
        /* activity mungkin sudah dimusnahkan (dibuka semula): executor ditutup → jangan ranapkan app */
        try { loader.submit(() -> {
            try {
                while (paused) Thread.sleep(1000);
                act.callJs("onTts", "loading", key);
                load(key);
            } catch (Throwable e) { Log.w(TAG, "muat " + key + ": " + e); act.callJs("onTts", "loadfail", key); }
            finally { queued.remove(key); }
        }); } catch (java.util.concurrent.RejectedExecutionException e) { queued.remove(key); }
    }

    /** id = untuk panggilan balik onTts; voice = en_male | en_female untuk ayat English. */
    void speak(int id, String text, String lang, float rate, String enVoice, Runnable fallback) {
        boolean ms0 = lang == null || lang.startsWith("ms") || lang.startsWith("id");
        String key0 = ms0 ? "ms" : ("en_female".equals(enVoice) ? "en_female" : "en_male");
        if (!loaded.containsKey(key0)) {   // model belum sedia: jangan tunggu, guna Google sekarang dan muat di latar
            stop(); preload(key0); if (fallback != null) act.runOnUiThread(fallback); return;
        }
        if (dead) { if (fallback != null) act.runOnUiThread(fallback); return; }
        stop = true; current = id;
        try { worker.submit(() -> {
            if (current != id) return;
            stop = false;
            try {
                boolean ms = ms0;
                String key = key0;
                OfflineTts tts = loaded.get(key);
                if (tts == null) throw new IllegalStateException("model " + key + " belum dimuat");
                /* pecah ayat DULU (model BM tiada tanda baca), kemudian sediakan setiap ayat; jeda pendek antara ayat */
                List<String> parts = new ArrayList<>();
                for (String p : TextChunks.split(text, !ms)) { String q = ms ? MalayText.prepare(p, msChars) : p; if (!q.trim().isEmpty()) parts.add(q); }
                act.callJs("onTts", "start", id);
                long frames = 0; int rateHz = tts.sampleRate();
                for (String p : parts) {
                    if (stop || current != id) break;
                    if (p.trim().isEmpty()) continue;
                    GeneratedAudio a = tts.generate(p, 0, Math.max(0.6f, Math.min(1.6f, rate)));
                    if (stop || current != id) break;
                    frames += play(a.samples, a.sampleRate);
                    if (ms) frames += play(new float[a.sampleRate / 6], a.sampleRate);   // jeda ~0.17 s
                    rateHz = a.sampleRate;
                }
                if (!stop && current == id) waitDone(frames, rateHz);
                act.callJs("onTts", "end", id);
            } catch (Throwable e) {
                Log.w(TAG, "suara offline gagal: " + e);
                if (current == id && fallback != null) act.runOnUiThread(fallback); else act.callJs("onTts", "error", id);
            }
        }); } catch (java.util.concurrent.RejectedExecutionException e) { act.callJs("onTts", "error", id); }
    }

    void stop() {
        stop = true; current = -1;
        AudioTrack t = track;
        if (t != null) { try { t.pause(); t.flush(); } catch (Exception ignored) {} }
    }

    void shutdown() {
        dead = true; main.removeCallbacks(preloadLater);
        stop(); loader.shutdownNow();
        try { worker.submit(() -> { for (OfflineTts t : loaded.values()) t.release(); loaded.clear(); if (track != null) { track.release(); track = null; } }); } catch (Exception ignored) {}
        worker.shutdown();
    }

    /* ---------- dalaman ---------- */

    private OfflineTts load(String key) throws Exception {
        OfflineTts t = loaded.get(key);
        if (t != null) return t;
        OfflineTtsConfig c = new OfflineTtsConfig();
        c.model.vits.model = "voices/" + key + "/model.onnx";
        c.model.vits.tokens = "voices/" + key + "/tokens.txt";
        if (!key.equals("ms")) c.model.vits.dataDir = prepareEspeak();
        c.model.numThreads = 2;   // 2 teras besar Kirin 980; selebihnya untuk UI & audio
        c.maxNumSentences = 1;
        long t0 = System.currentTimeMillis();
        t = new OfflineTts(am, c);
        if (dead) { t.release(); throw new IllegalStateException("enjin sudah ditutup"); }   // activity dimusnahkan semasa memuat
        Log.i(TAG, "model " + key + " dimuat dalam " + (System.currentTimeMillis() - t0) + " ms");
        if (key.equals("ms")) msChars = readTokens("voices/ms/tokens.txt");
        loaded.put(key, t);
        act.callJs("onTts", "ready", key);
        return t;
    }

    private Set<Character> readTokens(String path) {
        Set<Character> s = new HashSet<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(am.open(path), "UTF-8"))) {
            String line;
            while ((line = r.readLine()) != null) {
                if (line.isEmpty()) continue;
                char c = line.charAt(0);
                if (line.length() >= 2 && line.charAt(1) == ' ' || line.length() == 1) s.add(c);
                else if (line.startsWith(" ")) s.add(' ');
            }
        } catch (Exception e) { return null; }
        s.add(' ');
        return s;
    }

    private synchronized String prepareEspeak() {
        if (espeakDir != null) return espeakDir;
        File dir = new File(act.getFilesDir(), "voices/espeak-ng-data");
        File mark = new File(act.getFilesDir(), "voices/espeak.ver");
        try {
            String ver = DATA_VER + "-" + act.getPackageManager().getPackageInfo(act.getPackageName(), 0).getLongVersionCode();
            boolean ok = mark.exists() && ver.equals(new String(java.nio.file.Files.readAllBytes(mark.toPath()), "UTF-8"));
            if (!ok) {
                long t0 = System.currentTimeMillis();
                copyAssetDir("voices/espeak-ng-data", dir);
                try (OutputStream o = new FileOutputStream(mark)) { o.write(ver.getBytes("UTF-8")); }
                Log.i(TAG, "espeak-ng-data disalin dalam " + (System.currentTimeMillis() - t0) + " ms");
            }
        } catch (Exception e) { Log.w(TAG, "salin espeak-ng-data: " + e); }
        espeakDir = dir.getAbsolutePath();
        return espeakDir;
    }

    private void copyAssetDir(String from, File to) throws Exception {
        String[] list = am.list(from);
        if (list == null || list.length == 0) {   // fail
            to.getParentFile().mkdirs();
            try (InputStream in = am.open(from); OutputStream out = new FileOutputStream(to)) {
                byte[] b = new byte[64 * 1024]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
            }
            return;
        }
        to.mkdirs();
        for (String f : list) copyAssetDir(from + "/" + f, new File(to, f));
    }

    private int play(float[] samples, int rate) {
        int usage = AudioRoute.voiceToEarbud ? AudioAttributes.USAGE_VOICE_COMMUNICATION : AudioAttributes.USAGE_ASSISTANT;   // earbud: ikut saluran panggilan
        if (track == null || trackRate != rate || trackUsage != usage) {
            if (track != null) track.release();
            int min = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_FLOAT);
            track = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(usage).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                .setAudioFormat(new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_FLOAT).setSampleRate(rate).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(Math.max(min, rate * 4))
                .setTransferMode(AudioTrack.MODE_STREAM).build();
            trackRate = rate; trackUsage = usage;
        }
        if (track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) { track.flush(); track.play(); }
        int off = 0;
        while (off < samples.length && !stop) {
            int n = track.write(samples, off, Math.min(4096, samples.length - off), AudioTrack.WRITE_BLOCKING);
            if (n <= 0) break;
            off += n;
        }
        return off;
    }

    /** Setiap ucapan bermula dengan flush() + play(), jadi kepala main bermula dari 0: tunggu sehingga semua bingkai dimainkan. */
    private void waitDone(long frames, int rate) {
        AudioTrack t = track; if (t == null) return;
        long until = System.currentTimeMillis() + 1500 + frames * 1000L / Math.max(1, rate);
        try {
            while (!stop && System.currentTimeMillis() < until && (t.getPlaybackHeadPosition() & 0xffffffffL) < frames) Thread.sleep(30);
            t.stop();
        } catch (Exception ignored) {}
    }
}
