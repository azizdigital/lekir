package com.k2fsa.sherpa.onnx;

/* Lekir: salinan Java bagi kelas data Kotlin sherpa-onnx v1.13.8 (KeywordSpotter.kt / OnlineRecognizer.kt, Apache-2.0).
   Nama dan jenis medan MESTI sama: JNI membacanya dengan GetFieldID. */
public class KeywordSpotterResult {
    public final String keyword;
    public final String[] tokens;
    public final float[] timestamps;
    /* JNI cipta objek ini dengan pembina (String, String[], float[]) */
    public KeywordSpotterResult(String keyword, String[] tokens, float[] timestamps) { this.keyword = keyword; this.tokens = tokens; this.timestamps = timestamps; }
}
