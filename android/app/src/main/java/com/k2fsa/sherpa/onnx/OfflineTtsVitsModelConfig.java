package com.k2fsa.sherpa.onnx;

/* Lekir: salinan Java bagi kelas data Kotlin sherpa-onnx v1.13.8 (Tts.kt, Apache-2.0).
   Nama dan jenis medan MESTI sama: JNI membacanya dengan GetFieldID. */
public class OfflineTtsVitsModelConfig {
    public String model = "", lexicon = "", tokens = "", dataDir = "", dictDir = "";
    public float noiseScale = 0.667f, noiseScaleW = 0.8f, lengthScale = 1.0f;
}
