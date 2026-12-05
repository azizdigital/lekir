package my.lekir.app;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;

import java.io.*;
import java.nio.*;
import java.nio.file.*;
import java.util.*;

/** Ujian hos: kelas Java Lekir (salinan Tts.kt) + libsherpa-onnx-jni.so sebenar. Jana WAV BM & British, tulis untuk whisper. */
public class HostTtsTest {
    static void wav(String path, float[] s, int rate) throws IOException {
        ByteBuffer b = ByteBuffer.allocate(44 + s.length * 2).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes()).putInt(36 + s.length * 2).put("WAVEfmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
         .putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt(s.length * 2);
        for (float f : s) b.putShort((short) Math.max(-32768, Math.min(32767, Math.round(f * 32767))));
        Files.write(Paths.get(path), b.array());
    }
    static OfflineTts make(String v, String key, boolean espeak) {
        OfflineTtsConfig c = new OfflineTtsConfig();
        c.model.vits.model = v + "/" + key + "/model.onnx";
        c.model.vits.tokens = v + "/" + key + "/tokens.txt";
        if (espeak) c.model.vits.dataDir = v + "/espeak-ng-data";
        c.model.numThreads = 4;
        return new OfflineTts(null, c);
    }
    public static void main(String[] a) throws Exception {
        String v = a[0], out = a[1];
        Set<Character> tok = new HashSet<>();
        for (String line : Files.readAllLines(Paths.get(v + "/ms/tokens.txt"))) { if (line.isEmpty()) continue; if (line.startsWith(" ")) tok.add(' '); else tok.add(line.charAt(0)); }
        String msRaw = "Assalamualaikum Aziz. Sekarang pukul 10.30 pagi, suhu 31°C di Kemaman. Harga minyak RM2.05 seliter.";
        String[][] cases = { {"ms", msRaw}, {"en_male", "Good evening, Aziz. Lekir is online. All systems operational."}, {"en_female", "Copy that. Your next reminder is at three fifteen this afternoon."} };
        for (String[] c : cases) {
            OfflineTts t = make(v, c[0], !c[0].equals("ms"));
            long t0 = System.currentTimeMillis();
            StringBuilder all = new StringBuilder(); List<float[]> chunks = new ArrayList<>(); int rate = t.sampleRate(), n = 0;
            boolean isMs = c[0].equals("ms");
            for (String p : TextChunks.split(c[1], !isMs)) {
                String q = isMs ? MalayText.prepare(p, tok) : p; if (q.trim().isEmpty()) continue;
                if (isMs) System.out.println("  BM: " + q);
                GeneratedAudio g = t.generate(q, 0, 1.0f); chunks.add(g.samples); n += g.samples.length; rate = g.sampleRate;
                if (isMs) { chunks.add(new float[g.sampleRate / 6]); n += g.sampleRate / 6; }
            }
            float[] s = new float[n]; int o = 0; for (float[] ch : chunks) { System.arraycopy(ch, 0, s, o, ch.length); o += ch.length; }
            if (n < rate) throw new AssertionError(c[0] + ": audio terlalu pendek");
            wav(out + "/jni-" + c[0] + ".wav", s, rate);
            System.out.printf("%s: %.1f s audio dalam %d ms (%d Hz, %d bahagian)%n", c[0], n / (double) rate, System.currentTimeMillis() - t0, rate, chunks.size());
            t.release();
        }
        System.out.println("UJIAN JNI SUARA LULUS");
    }
}
