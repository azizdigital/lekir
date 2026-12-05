package my.lekir.app;

import java.io.*;
import java.nio.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;

/** Ujian hos: muat model, transkrip jfk.wav sekali penuh dan dalam 2 tetingkap (keepContext), semak hasil. */
public class WhisperHostTest {
    static float[] wav(String f) throws IOException {
        byte[] b = Files.readAllBytes(Paths.get(f));
        int data = 12; while (!(b[data] == 'd' && b[data + 1] == 'a' && b[data + 2] == 't' && b[data + 3] == 'a')) data += 8 + ByteBuffer.wrap(b, data + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
        int n = ByteBuffer.wrap(b, data + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt() / 2;
        ShortBuffer s = ByteBuffer.wrap(b, data + 8, n * 2).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer();
        float[] out = new float[n]; for (int i = 0; i < n; i++) out[i] = s.get(i) / 32768f; return out;
    }
    static String text(byte[] r) {
        if (r == null) throw new AssertionError("transcribe pulangkan null");
        StringBuilder sb = new StringBuilder();
        for (String line : new String(r, StandardCharsets.UTF_8).split("\n")) {
            String[] p = line.split("\t", 3); if (p.length < 3) continue;
            long t0 = Long.parseLong(p[0]), t1 = Long.parseLong(p[1]);
            if (t1 < t0) throw new AssertionError("masa segmen terbalik: " + line);
            System.out.println("  [" + t0 + "–" + t1 + " ms] " + p[2]); sb.append(p[2]).append(' ');
        }
        return sb.toString().toLowerCase();
    }
    public static void main(String[] a) throws Exception {
        System.load(new File(a[0]).getAbsolutePath());
        System.out.println("systemInfo: " + WhisperNative.systemInfo());
        long ctx = WhisperNative.init(a[1]);
        if (ctx == 0) throw new AssertionError("init gagal");
        if (WhisperNative.init("/tiada/model.bin") != 0) throw new AssertionError("init model tiada sepatutnya 0");
        float[] pcm = wav(a[2]);
        long t = System.currentTimeMillis();
        String full = text(WhisperNative.transcribe(ctx, pcm, 4, "en", "", false));
        System.out.println("penuh: " + (System.currentTimeMillis() - t) + " ms");
        if (!full.contains("ask not what your country can do for you")) throw new AssertionError("teks tidak dijangka: " + full);
        int half = pcm.length / 2;
        float[] p1 = java.util.Arrays.copyOfRange(pcm, 0, half), p2 = java.util.Arrays.copyOfRange(pcm, half, pcm.length);
        String w = text(WhisperNative.transcribe(ctx, p1, 4, "auto", "Mesyuarat dalam Bahasa Melayu dan English.", false))
                 + text(WhisperNative.transcribe(ctx, p2, 4, "auto", "Mesyuarat dalam Bahasa Melayu dan English.", true));
        if (!w.contains("country")) throw new AssertionError("tetingkap: " + w);
        t = System.currentTimeMillis();
        text(WhisperNative.transcribe(ctx, pcm, 4, "en", "", false));
        System.out.println("penuh (panas): " + (System.currentTimeMillis() - t) + " ms untuk " + (pcm.length / 16) + " ms audio");
        // batal di tengah jalan (seperti butang Batal semasa "kemas")
        Thread killer = new Thread(() -> { try { Thread.sleep(300); } catch (InterruptedException ignored) {} WhisperNative.abort(true); });
        killer.start(); t = System.currentTimeMillis();
        byte[] ab = WhisperNative.transcribe(ctx, pcm, 4, "en", "", false);
        killer.join();
        System.out.println("abort -> " + (ab == null ? "null" : ab.length + " bait") + " selepas " + (System.currentTimeMillis() - t) + " ms");
        if (ab != null && new String(ab, StandardCharsets.UTF_8).toLowerCase().contains("ask what you can do")) throw new AssertionError("abort tidak menghentikan transkrip");
        WhisperNative.abort(false);
        if (!text(WhisperNative.transcribe(ctx, pcm, 4, "en", "", false)).contains("country")) throw new AssertionError("selepas abort(false) gagal");
        WhisperNative.free(ctx);
        System.out.println("UJIAN JNI WHISPER LULUS");
    }
}
