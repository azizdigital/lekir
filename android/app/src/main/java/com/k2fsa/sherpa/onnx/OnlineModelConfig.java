package com.k2fsa.sherpa.onnx;

/* Lekir: salinan Java bagi kelas data Kotlin sherpa-onnx v1.13.8 (KeywordSpotter.kt / OnlineRecognizer.kt, Apache-2.0).
   Nama dan jenis medan MESTI sama: JNI membacanya dengan GetFieldID. */
public class OnlineModelConfig {
    public OnlineTransducerModelConfig transducer = new OnlineTransducerModelConfig();
    public OnlineParaformerModelConfig paraformer = new OnlineParaformerModelConfig();
    public OnlineZipformer2CtcModelConfig zipformer2Ctc = new OnlineZipformer2CtcModelConfig();
    public OnlineNeMoCtcModelConfig neMoCtc = new OnlineNeMoCtcModelConfig();
    public OnlineToneCtcModelConfig toneCtc = new OnlineToneCtcModelConfig();
    public String tokens = "";
    public int numThreads = 1;
    public boolean debug = false;
    public String provider = "cpu", modelType = "", modelingUnit = "", bpeVocab = "";
}
