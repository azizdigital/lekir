package com.k2fsa.sherpa.onnx;

import android.content.res.AssetManager;

/* Pembungkus Java untuk libsherpa-onnx-jni.so (sherpa-onnx v1.13.8). */
public class OfflineTts {
    static { System.loadLibrary("sherpa-onnx-jni"); }

    private long ptr;

    public OfflineTts(AssetManager assetManager, OfflineTtsConfig config) {
        ptr = assetManager != null ? newFromAsset(assetManager, config) : newFromFile(config);
        if (ptr == 0) throw new IllegalArgumentException("Konfigurasi suara tidak sah");
    }

    public int sampleRate() { return getSampleRate(ptr); }
    public int numSpeakers() { return getNumSpeakers(ptr); }
    public GeneratedAudio generate(String text, int sid, float speed) { return generateImpl(ptr, text, sid, speed); }
    public void release() { if (ptr != 0) { delete(ptr); ptr = 0; } }

    private native long newFromAsset(AssetManager assetManager, OfflineTtsConfig config);
    private native long newFromFile(OfflineTtsConfig config);
    private native void delete(long ptr);
    private native int getSampleRate(long ptr);
    private native int getNumSpeakers(long ptr);
    private native GeneratedAudio generateImpl(long ptr, String text, int sid, float speed);
}
