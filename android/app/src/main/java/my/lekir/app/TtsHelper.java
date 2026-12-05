package my.lekir.app;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/** Suara Lekir (mod biasa) guna enjin TTS Android. Disyorkan: "Speech Services by Google" + suara Bahasa Melayu. */
class TtsHelper {
    private final MainActivity act;
    private TextToSpeech tts;
    private boolean ready = false;
    private int pendingId = -1; private String pendingText, pendingLang; private float pendingRate = 1f, pendingPitch = 1f;

    TtsHelper(MainActivity act) {
        this.act = act;
        tts = new TextToSpeech(act, status -> {
            ready = status == TextToSpeech.SUCCESS;
            if (ready) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { act.callJs("onTts", "start", parse(id)); }
                    @Override public void onDone(String id) { act.callJs("onTts", "end", parse(id)); }
                    @Override public void onError(String id) { act.callJs("onTts", "error", parse(id)); }
                    @Override public void onStop(String id, boolean interrupted) { act.callJs("onTts", "end", parse(id)); }
                });
                if (pendingText != null) { speak(pendingId, pendingText, pendingLang, pendingRate, pendingPitch); pendingText = null; }
            }
        });
    }

    private static int parse(String id) { try { return Integer.parseInt(id); } catch (Exception e) { return -1; } }

    void speak(int id, String text, String lang, float rate, float pitch) {
        if (!ready) { pendingId = id; pendingText = text; pendingLang = lang; pendingRate = rate; pendingPitch = pitch; return; }
        Locale loc = Locale.forLanguageTag(lang == null ? "ms-MY" : lang);
        int r = tts.setLanguage(loc);
        if (r < TextToSpeech.LANG_AVAILABLE && "ms".equals(loc.getLanguage())) r = tts.setLanguage(new Locale("id", "ID"));
        if (r < TextToSpeech.LANG_AVAILABLE) tts.setLanguage(Locale.US);
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        Bundle params = new Bundle();
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, String.valueOf(id));
    }

    void stop() { if (tts != null) tts.stop(); }

    void shutdown() { if (tts != null) { tts.stop(); tts.shutdown(); } }
}
