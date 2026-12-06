package my.lekir.app;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/** Suara Lekir (mod biasa): enjin dalam app (offline, BM + English British) atau enjin TTS Android (Google) sebagai sandaran. */
class TtsHelper {
    private final MainActivity act;
    private TextToSpeech tts;
    private final VoiceEngine voice;
    private volatile String engine = "lekir", enVoice = "en_male";
    private volatile boolean ready = false, failed = false;
    private int pendingId = -1; private String pendingText, pendingLang; private float pendingRate = 1f, pendingPitch = 1f;

    TtsHelper(MainActivity act) {
        this.act = act;
        this.voice = new VoiceEngine(act);
        tts = new TextToSpeech(act, status -> {
            ready = status == TextToSpeech.SUCCESS;
            if (!ready) { failed = true; if (pendingText != null) { act.callJs("onTts", "error", pendingId); pendingText = null; } return; }   // tiada enjin TTS: jangan biar ucapan tergantung
            if (ready) {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { act.callJs("onTts", "start", parse(id)); }
                    @Override public void onDone(String id) { act.callJs("onTts", "end", parse(id)); }
                    @Override public void onError(String id) { act.callJs("onTts", "error", parse(id)); }
                    @Override public void onStop(String id, boolean interrupted) { act.callJs("onTts", "end", parse(id)); }
                });
                if (pendingText != null) { google(pendingId, pendingText, pendingLang, pendingRate, pendingPitch); pendingText = null; }
            }
        });
    }

    private static int parse(String id) { try { return Integer.parseInt(id); } catch (Exception e) { return -1; } }

    /** engine: lekir | google; en: en_male | en_female */
    void setVoice(String engine, String en) {
        this.engine = engine == null ? "lekir" : engine; this.enVoice = en == null ? "en_male" : en;
        voice.setEnVoice(this.enVoice);
        if ("lekir".equals(this.engine)) voice.preload(this.enVoice.equals("en_female") ? "en_female" : "en_male");
    }

    void setBusy(boolean busy) { voice.setPaused(busy); if (busy) voice.stop(); }

    boolean offlineAvailable() { return voice.available(); }

    void speak(int id, String text, String lang, float rate, float pitch) {
        if ("lekir".equals(engine) && voice.available()) {
            if (tts != null) tts.stop();
            voice.speak(id, text, lang, rate, enVoice, () -> google(id, text, lang, rate, pitch));
            return;
        }
        google(id, text, lang, rate, pitch);
    }

    private void google(int id, String text, String lang, float rate, float pitch) {
        if (failed) { act.callJs("onTts", "error", id); return; }
        if (!ready) { if (pendingText != null) act.callJs("onTts", "error", pendingId); pendingId = id; pendingText = text; pendingLang = lang; pendingRate = rate; pendingPitch = pitch; return; }
        Locale loc = Locale.forLanguageTag(lang == null ? "ms-MY" : lang);
        int r = tts.setLanguage(loc);
        if (r < TextToSpeech.LANG_AVAILABLE && "ms".equals(loc.getLanguage())) r = tts.setLanguage(new Locale("id", "ID"));
        if (r < TextToSpeech.LANG_AVAILABLE) tts.setLanguage(Locale.US);
        tts.setSpeechRate(rate);
        tts.setPitch(pitch);
        Bundle params = new Bundle();
        /* earbud aktif: suara ikut saluran panggilan Bluetooth; jika tidak, saluran pembantu biasa */
        tts.setAudioAttributes(new android.media.AudioAttributes.Builder()
            .setUsage(AudioRoute.voiceToEarbud ? android.media.AudioAttributes.USAGE_VOICE_COMMUNICATION : android.media.AudioAttributes.USAGE_ASSISTANT)
            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SPEECH).build());
        tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, String.valueOf(id));
    }

    void stop() { voice.stop(); if (tts != null) tts.stop(); }

    void shutdown() { voice.shutdown(); if (tts != null) { tts.stop(); tts.shutdown(); } }
}
