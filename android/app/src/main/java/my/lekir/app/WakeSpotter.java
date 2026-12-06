package my.lekir.app;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;

import com.k2fsa.sherpa.onnx.KeywordSpotter;
import com.k2fsa.sherpa.onnx.KeywordSpotterConfig;
import com.k2fsa.sherpa.onnx.KeywordSpotterResult;
import com.k2fsa.sherpa.onnx.OnlineStream;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/**
 * Wake word offline: dengar "Lekir" tanpa henti, tanpa internet, tanpa bunyi "beep" (sherpa-onnx KWS, model ~5 MB
 * dalam assets/voices/kws). Mic dibuka hanya semasa menunggu nama; bila nama dikesan, mic dilepaskan serta-merta
 * supaya pengecaman Google / Mod Live boleh guna mic.
 *
 * Penentukuran ("ajar sebutan"): rakam klip pendek, imbas dengan senarai sebutan (probe.txt), pilih sebutan yang
 * sepadan dengan suara pemilik. Hasil dihantar kepada JS (LekirNative.onKws).
 */
final class WakeSpotter {
    private static final String DIR = "voices/kws/";
    private static final int RATE = 16000;
    private final MainActivity act;
    private final Map<Float, KeywordSpotter> spotters = new HashMap<>();
    private final Map<String, float[]> clips = new HashMap<>();
    private volatile java.util.concurrent.atomic.AtomicBoolean runFlag = new java.util.concurrent.atomic.AtomicBoolean(false);
    private Thread thread;
    /* objek native hanya dilepaskan bila tiada benang menggunakannya (elak use-after-free) */
    private final java.util.concurrent.atomic.AtomicInteger users = new java.util.concurrent.atomic.AtomicInteger();
    private volatile boolean dead = false;
    private Boolean avail;

    WakeSpotter(MainActivity act) { this.act = act; }

    synchronized boolean available() {
        if (avail == null) { try (InputStream in = act.getAssets().open(DIR + "encoder.onnx")) { avail = true; } catch (Exception e) { avail = false; } }
        return avail;
    }

    String probe() {
        try (InputStream in = act.getAssets().open(DIR + "probe.txt")) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toString("UTF-8");
        } catch (Exception e) { return ""; }
    }

    private synchronized KeywordSpotter spotter(float thr) {
        KeywordSpotter k = spotters.get(thr);
        if (k != null) return k;
        KeywordSpotterConfig c = new KeywordSpotterConfig();
        c.modelConfig.transducer.encoder = DIR + "encoder.onnx";
        c.modelConfig.transducer.decoder = DIR + "decoder.onnx";
        c.modelConfig.transducer.joiner = DIR + "joiner.onnx";
        c.modelConfig.tokens = DIR + "tokens.txt";
        c.modelConfig.modelType = "zipformer2";
        c.modelConfig.numThreads = 1;
        c.keywordsFile = DIR + "keywords.txt";
        c.keywordsScore = 2.0f;
        c.keywordsThreshold = thr;
        c.numTrailingBlanks = 1;
        k = new KeywordSpotter(act.getAssets(), c);
        spotters.put(thr, k);
        return k;
    }

    private static AudioRecord openMic() {
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        AudioRecord r = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT, Math.max(min, RATE * 2));
        if (r.getState() != AudioRecord.STATE_INITIALIZED) { r.release(); return null; }
        return r;
    }

    /* ---------------- dengar berterusan ---------------- */
    void start(final int token, final String extra, final float thr) {
        stop();
        if (dead) return;
        final java.util.concurrent.atomic.AtomicBoolean run = new java.util.concurrent.atomic.AtomicBoolean(true);   // bendera sendiri bagi setiap benang
        runFlag = run;
        users.incrementAndGet();
        thread = new Thread(() -> {
            AudioRecord rec = null; OnlineStream s = null; String err = null; boolean hit = false;
            try {
                KeywordSpotter ks = spotter(thr);
                s = ks.createStream(extra);
                rec = openMic();
                if (rec == null) { err = "mic-busy"; return; }
                rec.startRecording();
                short[] buf = new short[RATE / 10]; float[] f = new float[buf.length]; int bad = 0;
                while (run.get()) {
                    int n = rec.read(buf, 0, buf.length);
                    if (n <= 0) { if (++bad > 30) { err = "mic-read"; break; } continue; }
                    bad = 0;
                    if (f.length != n) f = new float[n];
                    for (int i = 0; i < n; i++) f[i] = buf[i] / 32768f;
                    s.acceptWaveform(f, RATE);
                    while (run.get() && ks.isReady(s)) {
                        ks.decode(s);
                        KeywordSpotterResult r = ks.getResult(s);
                        if (r != null && r.keyword != null && !r.keyword.isEmpty()) { ks.reset(s); hit = true; run.set(false); break; }
                    }
                }
            } catch (Throwable e) { err = "kws: " + e.getMessage(); }
            finally {
                if (rec != null) { try { rec.stop(); } catch (Exception ignored) {} rec.release(); }   // lepaskan mic SEBELUM beritahu JS
                if (s != null) s.release();
                done();
                if (hit) { act.callJs("onSpeech", "final", "Lekir", token); act.callJs("onSpeech", "end", "", token); }
                else if (err != null) { act.callJs("onSpeech", "error", err, token); act.callJs("onSpeech", "end", "", token); }
            }
        }, "lekir-wake");
        thread.setPriority(Thread.NORM_PRIORITY - 1);
        thread.start();
    }

    /** hentikan dan tunggu mic dilepaskan (maks 600 ms) */
    void stop() {
        runFlag.set(false);
        Thread t = thread; thread = null;
        if (t != null && t != Thread.currentThread()) { try { t.join(600); } catch (InterruptedException ignored) {} }
    }

    boolean listening() { return runFlag.get(); }

    private void done() { if (users.decrementAndGet() == 0 && dead) releaseAll(); }
    private synchronized void releaseAll() { for (KeywordSpotter k : spotters.values()) k.release(); spotters.clear(); }

    /* ---------------- penentukuran ---------------- */
    void record(final String id, final double seconds) {
        stop();
        new Thread(() -> {
            AudioRecord rec = openMic();
            if (rec == null) { act.callJs("onKws", "recorded", id, "{\"error\":\"mic-busy\"}"); return; }
            int total = (int) (RATE * seconds), got = 0; float[] out = new float[total]; short[] buf = new short[RATE / 10]; double sq = 0, peak = 0;
            try {
                rec.startRecording();
                while (got < total) {
                    int n = rec.read(buf, 0, Math.min(buf.length, total - got)); if (n <= 0) break;
                    for (int i = 0; i < n; i++) { float v = buf[i] / 32768f; out[got + i] = v; sq += v * v; peak = Math.max(peak, Math.abs(v)); }
                    got += n;
                }
            } finally { try { rec.stop(); } catch (Exception ignored) {} rec.release(); }
            synchronized (clips) { clips.put(id, out); }
            String js = "{}";
            try { js = new JSONObject().put("rms", Math.sqrt(sq / Math.max(1, got))).put("peak", peak).put("sec", got / (double) RATE).toString(); } catch (Exception ignored) {}
            act.callJs("onKws", "recorded", id, js);
        }, "lekir-kws-rec").start();
    }

    void scan(final String id, final String keywords, final float thr) {
        if (dead) return;
        users.incrementAndGet();
        new Thread(() -> {
            float[] a; synchronized (clips) { a = clips.get(id); }
            JSONObject o = new JSONObject();
            try {
                if (a == null) { o.put("error", "no-clip"); }
                else {
                    KeywordSpotter ks = spotter(thr);
                    OnlineStream s = ks.createStream(keywords);
                    Set<String> hits = new LinkedHashSet<>();
                    float[] pad = new float[RATE / 2];
                    float[][] parts = { pad, a, pad, pad };
                    for (float[] p : parts) for (int off = 0; off < p.length; off += 1600) {
                        float[] ch = java.util.Arrays.copyOfRange(p, off, Math.min(p.length, off + 1600));
                        s.acceptWaveform(ch, RATE);
                        while (ks.isReady(s)) { ks.decode(s); KeywordSpotterResult r = ks.getResult(s); if (r != null && r.keyword != null && !r.keyword.isEmpty()) { hits.add(r.keyword); ks.reset(s); } }
                    }
                    s.release();
                    o.put("hits", new JSONArray(hits));
                }
            } catch (Throwable e) { try { o.put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) {} }
            done();
            act.callJs("onKws", "scan", id, o.toString());
        }, "lekir-kws-scan").start();
    }

    void shutdown() {
        dead = true;
        stop();
        if (users.get() == 0) releaseAll();   // jika masih digunakan, benang terakhir yang melepaskan
        synchronized (clips) { clips.clear(); }
    }
}
