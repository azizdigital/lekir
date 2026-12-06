package my.lekir.app;

import com.k2fsa.sherpa.onnx.*;

import java.nio.file.*;
import java.util.*;

/** Ujian hos: kelas Java Lekir (salinan KeywordSpotter.kt) + libsherpa-onnx-jni.so sebenar.
 *  Suara "Lekir" dijana oleh enjin suara offline yang sama, kemudian disuap sedikit demi sedikit seperti mic. */
public class HostKwsTest {
    static KeywordSpotter spotter(String k, float thr) {
        KeywordSpotterConfig c = new KeywordSpotterConfig();
        c.modelConfig.transducer.encoder = k + "/encoder.onnx";
        c.modelConfig.transducer.decoder = k + "/decoder.onnx";
        c.modelConfig.transducer.joiner = k + "/joiner.onnx";
        c.modelConfig.tokens = k + "/tokens.txt";
        c.modelConfig.modelType = "zipformer2";
        c.modelConfig.numThreads = 1;
        c.keywordsFile = k + "/keywords.txt";
        c.keywordsScore = 2.0f; c.keywordsThreshold = thr; c.numTrailingBlanks = 1;
        return new KeywordSpotter(null, c);
    }
    static float[] to16k(float[] s, int rate) {
        int n = (int) ((long) s.length * 16000 / rate); float[] o = new float[n];
        for (int i = 0; i < n; i++) { double p = i * (double) rate / 16000; int a = (int) p; double f = p - a; o[i] = (float) (s[Math.min(a, s.length - 1)] * (1 - f) + s[Math.min(a + 1, s.length - 1)] * f); }
        return o;
    }
    /** suap 100 ms setiap kali (macam AudioRecord), pulangkan label yang dikesan */
    static List<String> scan(KeywordSpotter ks, String extra, float[] a) {
        OnlineStream s = ks.createStream(extra);
        List<String> hits = new ArrayList<>();
        float[] pad = new float[8000];
        List<float[]> parts = new ArrayList<>(Arrays.asList(pad, a, pad, pad));
        for (float[] p : parts) for (int o = 0; o < p.length; o += 1600) {
            s.acceptWaveform(Arrays.copyOfRange(p, o, Math.min(p.length, o + 1600)), 16000);
            while (ks.isReady(s)) { ks.decode(s); KeywordSpotterResult r = ks.getResult(s); if (r != null && r.keyword != null && !r.keyword.isEmpty()) { hits.add(r.keyword); ks.reset(s); } }
        }
        s.release();
        return hits;
    }
    public static void main(String[] a) throws Exception {
        String voices = a[0], kws = a[1];
        String probe = String.join("/", Files.readAllLines(Paths.get(kws + "/probe.txt")));
        KeywordSpotter ks = spotter(kws, 0.22f), low = spotter(kws, 0.12f);
        String[] pos = { "Lekir", "Hey Lekir", "Lekir, what time is it?", "Lekir, apa khabar?" };
        String[] neg = { "Let me check the weather today.", "Selamat pagi semua.", "Terima kasih banyak.", "Please call me later." };
        int tp = 0, fp = 0, probeHit = 0, total = 0;
        for (String v : new String[] { "en_male", "en_female" }) {
            OfflineTtsConfig c = new OfflineTtsConfig();
            c.model.vits.model = voices + "/" + v + "/model.onnx"; c.model.vits.tokens = voices + "/" + v + "/tokens.txt"; c.model.vits.dataDir = voices + "/espeak-ng-data"; c.model.numThreads = 2;
            OfflineTts t = new OfflineTts(null, c);
            for (String p : pos) {
                GeneratedAudio g = t.generate(p, 0, 1.0f); float[] au = to16k(g.samples, g.sampleRate);
                long t0 = System.nanoTime();
                List<String> h = scan(ks, "", au), pr = scan(low, probe, au);
                double ms = (System.nanoTime() - t0) / 1e6, sec = au.length / 16000.0;
                total++; if (!h.isEmpty()) tp++; if (!pr.isEmpty()) probeHit++;
                System.out.printf("%-9s %-28s lalai=%s probe=%s (%.0f ms untuk %.1f s audio x2)%n", v, p, h, pr, ms, sec);
            }
            for (String p : neg) {
                GeneratedAudio g = t.generate(p, 0, 1.0f);
                List<String> h = scan(ks, "", to16k(g.samples, g.sampleRate));
                if (!h.isEmpty()) fp++;
                System.out.printf("%-9s %-28s (bukan) lalai=%s%n", v, p, h);
            }
            t.release();
        }
        ks.release(); low.release();
        System.out.printf("dikesan %d/%d, probe %d/%d, salah kesan %d/8%n", tp, total, probeHit, total, fp);
        if (probeHit < total / 2) throw new AssertionError("probe terlalu sedikit mengesan");
        /* kepekaan lalai (sama dengan app): mesti mengesan sekurang-kurangnya 2, dan hampir tiada salah kesan */
        if (tp < 2) throw new AssertionError("pengesanan lalai terlalu rendah: " + tp + "/" + total);
        if (fp > 1) throw new AssertionError("terlalu banyak salah kesan: " + fp + "/8");
        System.out.println("UJIAN JNI WAKE WORD LULUS");
    }
}
