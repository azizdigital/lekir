package com.k2fsa.sherpa.onnx;

/* Lekir: salinan Java bagi kelas data Kotlin sherpa-onnx v1.13.8 (KeywordSpotter.kt / OnlineRecognizer.kt, Apache-2.0).
   Nama dan jenis medan MESTI sama: JNI membacanya dengan GetFieldID. */
public class KeywordSpotterConfig {
    public FeatureConfig featConfig = new FeatureConfig();
    public OnlineModelConfig modelConfig = new OnlineModelConfig();
    public int maxActivePaths = 4;
    public String keywordsFile = "keywords.txt";
    public float keywordsScore = 1.5f, keywordsThreshold = 0.25f;
    public int numTrailingBlanks = 2;
}
