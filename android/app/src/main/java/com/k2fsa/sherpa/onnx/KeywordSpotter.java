package com.k2fsa.sherpa.onnx;

import android.content.res.AssetManager;

/* Pembungkus Java untuk pengesan kata kunci (wake word offline), sherpa-onnx v1.13.8. */
public class KeywordSpotter {
    static { System.loadLibrary("sherpa-onnx-jni"); }
    private long ptr;

    public KeywordSpotter(AssetManager assetManager, KeywordSpotterConfig config) {
        ptr = assetManager != null ? newFromAsset(assetManager, config) : newFromFile(config);
        if (ptr == 0) throw new IllegalArgumentException("Konfigurasi pengesan kata kunci tidak sah");
    }
    /** keywords tambahan untuk strim ini sahaja (dipisah "/"), ditambah kepada fail keywords asal */
    public OnlineStream createStream(String keywords) { return new OnlineStream(createStream(ptr, keywords == null ? "" : keywords)); }
    public boolean isReady(OnlineStream s) { return isReady(ptr, s.ptr); }
    public void decode(OnlineStream s) { decode(ptr, s.ptr); }
    public void reset(OnlineStream s) { reset(ptr, s.ptr); }
    public KeywordSpotterResult getResult(OnlineStream s) { return getResult(ptr, s.ptr); }
    public void release() { if (ptr != 0) { delete(ptr); ptr = 0; } }

    private native long newFromAsset(AssetManager assetManager, KeywordSpotterConfig config);
    private native long newFromFile(KeywordSpotterConfig config);
    private native void delete(long ptr);
    private native long createStream(long ptr, String keywords);
    private native boolean isReady(long ptr, long streamPtr);
    private native void decode(long ptr, long streamPtr);
    private native void reset(long ptr, long streamPtr);
    private native KeywordSpotterResult getResult(long ptr, long streamPtr);
}
