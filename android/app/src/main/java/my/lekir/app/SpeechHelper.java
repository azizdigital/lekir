package my.lekir.app;

import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.util.ArrayList;

/** Pengecaman suara Android. Dalam mod wake word, bunyi "beep" dimatikan supaya tak berbunyi setiap beberapa saat. */
class SpeechHelper {
    private final MainActivity act;
    private final AudioManager audio;
    private SpeechRecognizer rec;
    private int token = 0;
    private boolean ended = true, muted = false;
    private String lastPartial = "";

    SpeechHelper(MainActivity act) {
        this.act = act;
        this.audio = (AudioManager) act.getSystemService(Context.AUDIO_SERVICE);
        restoreVolume(act);   // jika app mati semasa bunyi disenyapkan, pulihkan sekarang
    }

    /** Bunyi media/sistem/notifikasi disenyapkan semasa wake word (supaya tiada "beep" Google). Bendera disimpan
     *  supaya jika app mati semasa senyap, bunyi dipulihkan bila dibuka semula (atau oleh CrashSaver). */
    static void restoreVolume(Context c) {
        android.content.SharedPreferences p = c.getSharedPreferences("lekir", Context.MODE_PRIVATE);
        if (!p.getBoolean("wakeMuted", false)) return;
        AudioManager a = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        try {
            a.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_UNMUTE, 0);
            a.adjustStreamVolume(AudioManager.STREAM_SYSTEM, AudioManager.ADJUST_UNMUTE, 0);
            a.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, AudioManager.ADJUST_UNMUTE, 0);
        } catch (Exception ignored) {}
        p.edit().putBoolean("wakeMuted", false).commit();
    }

    void start(String lang, int tk, boolean wake, boolean preferOffline) {
        stopInternal();
        token = tk; ended = false; lastPartial = "";
        if (!SpeechRecognizer.isRecognitionAvailable(act)) { emit("error", "unsupported"); emit("end", ""); return; }
        if (rec == null) rec = SpeechRecognizer.createSpeechRecognizer(act);
        final int my = tk;
        rec.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) {}
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float rmsdB) {}
            @Override public void onBufferReceived(byte[] buffer) {}
            @Override public void onEndOfSpeech() {}
            @Override public void onEvent(int eventType, Bundle params) {}
            @Override public void onPartialResults(Bundle b) {
                if (my != token) return;
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).isEmpty()) { lastPartial = r.get(0); emit("partial", lastPartial); }
            }
            @Override public void onResults(Bundle b) {
                if (my != token) return;
                ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                String text = (r != null && !r.isEmpty() && r.get(0) != null) ? r.get(0) : lastPartial;
                emit("final", text); finish();
            }
            @Override public void onError(int error) {
                if (my != token) return;
                String e;
                switch (error) {
                    case SpeechRecognizer.ERROR_NO_MATCH:
                    case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: e = "no-speech"; break;
                    case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: e = "not-allowed"; break;
                    case SpeechRecognizer.ERROR_NETWORK:
                    case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: e = "network"; break;
                    case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: e = "busy"; recreate(); break;
                    case SpeechRecognizer.ERROR_CLIENT: e = "aborted"; recreate(); break;
                    default: e = "error-" + error; recreate();
                }
                if (!lastPartial.isEmpty() && e.equals("no-speech")) emit("final", lastPartial);
                else emit("error", e);
                finish();
            }
        });
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
        if (preferOffline) i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
        if (wake) {
            i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1200L);
            mute(true);
        }
        try { rec.startListening(i); }
        catch (Exception ex) { emit("error", "start-failed"); finish(); }
    }

    private void finish() {
        if (ended) return;
        ended = true; mute(false); emit("end", "");
    }

    void stop() { stopInternal(); }

    private void stopInternal() {
        token++;
        if (rec != null) { try { rec.cancel(); } catch (Exception ignored) {} }
        ended = true; mute(false);
    }

    private void recreate() {
        try { if (rec != null) rec.destroy(); } catch (Exception ignored) {}
        rec = null;
    }

    void destroy() { stopInternal(); recreate(); }

    private void mute(boolean on) {
        if (on == muted || audio == null) return;
        try {
            int dir = on ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE;
            audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, dir, 0);
            audio.adjustStreamVolume(AudioManager.STREAM_SYSTEM, dir, 0);
            audio.adjustStreamVolume(AudioManager.STREAM_NOTIFICATION, dir, 0);
            muted = on;
            act.getSharedPreferences("lekir", Context.MODE_PRIVATE).edit().putBoolean("wakeMuted", on).apply();
        } catch (Exception ignored) {}
    }

    private void emit(String type, String text) { act.callJs("onSpeech", type, text, token); }
}
