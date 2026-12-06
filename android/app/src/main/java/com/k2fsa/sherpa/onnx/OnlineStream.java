package com.k2fsa.sherpa.onnx;

/* Pembungkus Java untuk OnlineStream (sherpa-onnx v1.13.8). */
public class OnlineStream {
    static { System.loadLibrary("sherpa-onnx-jni"); }
    long ptr;
    public OnlineStream(long ptr) { if (ptr == 0) throw new IllegalArgumentException("OnlineStream gagal dicipta"); this.ptr = ptr; }
    public void acceptWaveform(float[] samples, int sampleRate) { acceptWaveform(ptr, samples, sampleRate); }
    public void inputFinished() { inputFinished(ptr); }
    public void release() { if (ptr != 0) { delete(ptr); ptr = 0; } }
    private native void acceptWaveform(long ptr, float[] samples, int sampleRate);
    private native void inputFinished(long ptr);
    private native void delete(long ptr);
}
