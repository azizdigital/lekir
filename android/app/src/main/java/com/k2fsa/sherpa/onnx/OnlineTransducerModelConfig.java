package com.k2fsa.sherpa.onnx;

/* Lekir: salinan Java bagi kelas data Kotlin sherpa-onnx v1.13.8 (KeywordSpotter.kt / OnlineRecognizer.kt, Apache-2.0).
   Nama dan jenis medan MESTI sama: JNI membacanya dengan GetFieldID. */
public class OnlineTransducerModelConfig {
    public String encoder = "", decoder = "", joiner = "";
    public QnnConfig qnnConfig = new QnnConfig();
}
