package my.lekir.app;

import android.os.Build;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

/** Lekir · transkrip mesyuarat OFFLINE di phone dengan whisper.cpp.
 *  Model dimuat turun sekali (WiFi) ke fail app; selepas itu tiada internet diperlukan.
 *  Semua kerja berjalan satu-satu di belakang; keputusan dihantar ke JS melalui LekirNative.onWhisper. */
class WhisperEngine {
    static final int RATE = 16000;
    private static Boolean libOk = null;
    private static String libWhy = "";

    private final MainActivity act;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ExecutorService dl = Executors.newSingleThreadExecutor();
    private final OkHttpClient http = new OkHttpClient.Builder().connectTimeout(30, TimeUnit.SECONDS).readTimeout(120, TimeUnit.SECONDS).build();
    private final AtomicInteger pending = new AtomicInteger();
    private volatile boolean cancelFlag = false;
    private volatile String downloading = null;
    private volatile int dlPct = -1;
    private long ctx = 0;
    private String ctxModel = null;

    WhisperEngine(MainActivity act) { this.act = act; }

    /* ---------- pustaka native ---------- */
    static synchronized boolean loadLib() {
        if (libOk != null) return libOk;
        try {
            String abi = Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : "";
            String cpu = readCpuinfo();
            boolean fp16 = cpu.contains("asimdhp") || cpu.contains("fphp");
            boolean dot = cpu.contains("asimddp");
            if (!"arm64-v8a".equals(abi) || !fp16 || !dot) { libOk = false; libWhy = "cpu"; return false; }
            try { System.loadLibrary("omp"); } catch (Throwable ignored) {}   // OpenMP (dibungkus dari NDK)
            System.loadLibrary("lekirwhisper");
            libOk = true;
        } catch (Throwable t) { libOk = false; libWhy = "missing"; }
        return libOk;
    }
    private static String readCpuinfo() {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new FileReader("/proc/cpuinfo"))) {
            String l; while ((l = r.readLine()) != null) if (l.toLowerCase().startsWith("features")) sb.append(l).append('\n');
        } catch (Exception ignored) {}
        return sb.toString();
    }

    /* ---------- model ---------- */
    private File dir() { File d = new File(act.getFilesDir(), "whisper"); if (!d.exists()) d.mkdirs(); return d; }
    File modelFile(String m) { return new File(dir(), "ggml-" + safe(m) + ".bin"); }
    private static String safe(String m) { return m == null ? "base" : m.replaceAll("[^a-z0-9._-]", ""); }

    String status() {
        try {
            JSONObject o = new JSONObject();
            o.put("lib", loadLib()); o.put("why", libWhy);
            JSONObject ms = new JSONObject();
            for (String m : new String[]{"tiny", "base", "small"}) {
                File f = modelFile(m);
                ms.put(m, new JSONObject().put("ready", f.exists() && f.length() > 10_000_000L).put("bytes", f.exists() ? f.length() : 0));
            }
            o.put("models", ms);
            o.put("downloading", downloading == null ? JSONObject.NULL : downloading);
            o.put("pct", dlPct);
            o.put("pending", pending.get());
            o.put("freeBytes", act.getFilesDir().getUsableSpace());
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }

    void download(String model) {
        final String m = safe(model);
        if (downloading != null) return;
        downloading = m; dlPct = 0;
        dl.submit(() -> {
            File out = modelFile(m), part = new File(out.getPath() + ".part");
            String err = null;
            try {
                Request req = new Request.Builder().url("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-" + m + ".bin").header("User-Agent", "Lekir").build();
                try (Response res = http.newCall(req).execute()) {
                    if (!res.isSuccessful() || res.body() == null) throw new Exception("HTTP " + res.code());
                    long total = res.body().contentLength();
                    if (total > 0 && act.getFilesDir().getUsableSpace() < total + 50_000_000L) throw new Exception("storan tidak cukup");
                    try (InputStream in = res.body().byteStream(); FileOutputStream fo = new FileOutputStream(part)) {
                        byte[] buf = new byte[1 << 16]; long got = 0; int n, last = -1;
                        while ((n = in.read(buf)) > 0) {
                            fo.write(buf, 0, n); got += n;
                            int pct = total > 0 ? (int) (got * 100 / total) : -1;
                            if (pct != last) { last = pct; dlPct = pct; emit("dl", new JSONObject().put("model", m).put("pct", pct)); }
                        }
                    }
                }
                if (part.length() < 10_000_000L) throw new Exception("fail model tidak lengkap");
                if (out.exists()) out.delete();
                if (!part.renameTo(out)) throw new Exception("gagal simpan model");
            } catch (Exception e) { err = e.getMessage(); part.delete(); }
            downloading = null; dlPct = -1;
            try { emit("dl", new JSONObject().put("model", m).put("done", err == null).put("error", err == null ? JSONObject.NULL : err)); } catch (Exception ignored) {}
        });
    }

    boolean deleteModel(String model) {
        worker.submit(() -> { if (safe(model).equals(ctxModel)) releaseNow(); });
        return modelFile(model).delete();
    }

    /* ---------- transkrip ---------- */
    private boolean ensure(String model) {
        if (!loadLib()) return false;
        String m = safe(model);
        if (ctx != 0 && m.equals(ctxModel)) return true;
        releaseNow();
        File f = modelFile(m);
        if (!f.exists()) return false;
        ctx = WhisperNative.init(f.getAbsolutePath());
        ctxModel = ctx != 0 ? m : null;
        return ctx != 0;
    }
    private void releaseNow() { if (ctx != 0) { WhisperNative.free(ctx); ctx = 0; ctxModel = null; } }
    void release() { worker.submit(this::releaseNow); }

    private static int threads() { return Math.max(2, Math.min(4, Runtime.getRuntime().availableProcessors())); }

    private static float[] pcmToFloat(byte[] pcm, int off, int len) {
        int n = len / 2; float[] f = new float[n];
        ByteBuffer bb = ByteBuffer.wrap(pcm, off, n * 2).order(ByteOrder.LITTLE_ENDIAN);
        for (int i = 0; i < n; i++) f[i] = bb.getShort() / 32768f;
        return f;
    }

    private JSONArray parse(byte[] out, double offsetSec) throws Exception {
        JSONArray arr = new JSONArray();
        if (out == null) return arr;
        for (String line : new String(out, StandardCharsets.UTF_8).split("\n")) {
            String[] p = line.split("\t", 3);
            if (p.length < 3) continue;
            String text = p[2].trim();
            if (text.isEmpty() || text.matches("^\\[.*\\]$") || text.matches("^\\(.*\\)$")) continue;   // [BLANK_AUDIO], (muzik)
            double s = Long.parseLong(p[0]) / 1000.0 + offsetSec, e = Long.parseLong(p[1]) / 1000.0 + offsetSec;
            arr.put(new JSONObject().put("start", s).put("end", e).put("text", text));
        }
        return arr;
    }

    /** Potongan semasa mesyuarat (PCM16 16 kHz, base64). */
    void chunk(String job, String b64, double offsetSec, String model, String lang, String prompt) {
        pending.incrementAndGet();
        worker.submit(() -> {
            try {
                if (cancelFlag) return;
                if (!ensure(model)) { emit("seg", new JSONObject().put("job", job).put("ok", false).put("error", "model")); return; }
                byte[] pcm = Base64.decode(b64, Base64.NO_WRAP);
                byte[] out = WhisperNative.transcribe(ctx, pcmToFloat(pcm, 0, pcm.length), threads(), lang, prompt, false);
                emit("seg", new JSONObject().put("job", job).put("ok", out != null).put("offset", offsetSec).put("segments", parse(out, offsetSec)));
            } catch (Throwable t) {
                try { emit("seg", new JSONObject().put("job", job).put("ok", false).put("error", String.valueOf(t.getMessage()))); } catch (Exception ignored) {}
            } finally { pending.decrementAndGet(); }
        });
    }

    /** Proses semula keseluruhan rakaman (lebih kemas: potong di tempat senyap, ingat konteks). */
    void file(String job, File pcmFile, String model, String lang, String prompt) {
        pending.incrementAndGet();
        cancelFlag = false;
        worker.submit(() -> {
            JSONArray all = new JSONArray();
            try {
                if (!ensure(model)) { emit("file", new JSONObject().put("job", job).put("ok", false).put("error", "model")); return; }
                long total = pcmFile.length(), pos = 0;
                final int win = 30 * RATE * 2, look = 4 * RATE * 2, frame = RATE / 10 * 2;
                boolean first = true;
                try (RandomAccessFile raf = new RandomAccessFile(pcmFile, "r")) {
                    while (pos < total) {
                        if (cancelFlag) { emit("file", new JSONObject().put("job", job).put("ok", false).put("error", "cancel")); return; }
                        int len = (int) Math.min(win, total - pos);
                        byte[] buf = new byte[len];
                        raf.seek(pos); raf.readFully(buf);
                        int cut = len;
                        if (pos + len < total && len > look) {           // cari 100 ms paling senyap dalam 4 s terakhir
                            long best = Long.MAX_VALUE;
                            for (int i = len - look; i + frame <= len; i += frame) {
                                long e = 0;
                                for (int j = i; j + 1 < i + frame; j += 8) { short v = (short) ((buf[j] & 0xff) | (buf[j + 1] << 8)); e += (long) v * v; }
                                if (e < best) { best = e; cut = i + frame / 2; }
                            }
                            cut -= cut % 2;
                        }
                        if (cut >= RATE) {                                // abaikan < 0.5 s
                            double off = pos / 2.0 / RATE;
                            byte[] out = WhisperNative.transcribe(ctx, pcmToFloat(buf, 0, cut), threads(), lang, prompt, !first);
                            JSONArray segs = parse(out, off);
                            for (int k = 0; k < segs.length(); k++) all.put(segs.get(k));
                            first = false;
                        }
                        pos += cut;
                        emit("progress", new JSONObject().put("job", job).put("pct", (int) (pos * 100 / Math.max(1, total))));
                    }
                }
                emit("file", new JSONObject().put("job", job).put("ok", true).put("segments", all));
            } catch (Throwable t) {
                try { emit("file", new JSONObject().put("job", job).put("ok", false).put("error", String.valueOf(t.getMessage())).put("segments", all)); } catch (Exception ignored) {}
            } finally { pending.decrementAndGet(); }
        });
    }

    void cancel() { cancelFlag = true; if (Boolean.TRUE.equals(libOk)) WhisperNative.abort(true); worker.submit(() -> { cancelFlag = false; if (Boolean.TRUE.equals(libOk)) WhisperNative.abort(false); }); }

    void shutdown() { cancelFlag = true; if (Boolean.TRUE.equals(libOk)) WhisperNative.abort(true); try { worker.submit(this::releaseNow); } catch (Exception ignored) {} worker.shutdown(); dl.shutdownNow(); }

    private void emit(String type, JSONObject o) { act.callJs("onWhisper", type, o.toString()); }
}
