package my.lekir.app;

/** Lekir · fungsi native whisper.cpp (lihat src/main/cpp/lekir_whisper.c). */
final class WhisperNative {
    private WhisperNative() {}
    static native long init(String modelPath);
    static native void free(long ctx);
    static native void abort(boolean on);
    static native String systemInfo();
    /** Pulangkan bait UTF-8: "t0_ms\tt1_ms\tteks\n" bagi setiap segmen, atau null jika gagal. */
    static native byte[] transcribe(long ctx, float[] audio, int threads, String lang, String prompt, boolean keepContext);
}
