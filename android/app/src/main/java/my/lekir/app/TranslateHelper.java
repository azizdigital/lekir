package my.lekir.app;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import java.util.HashMap;
import java.util.Map;

/** Terjemah offline dengan ML Kit: BM, English, Mandarin, Tamil, Arab (pakej bahasa dimuat turun sekali). */
class TranslateHelper {
    interface Cb { void done(boolean ok, String text); }
    private final MainActivity act;
    private final Map<String, Translator> cache = new HashMap<>();

    TranslateHelper(MainActivity act) { this.act = act; }

    void translate(String text, String from, String to, Cb cb) {
        String src = TranslateLanguage.fromLanguageTag(from), dst = TranslateLanguage.fromLanguageTag(to);
        if (src == null || dst == null) { cb.done(false, "Bahasa tidak disokong"); return; }
        String key = src + ">" + dst;
        Translator t = cache.get(key);
        if (t == null) {
            t = Translation.getClient(new TranslatorOptions.Builder().setSourceLanguage(src).setTargetLanguage(dst).build());
            cache.put(key, t);
        }
        final Translator tr = t;
        tr.downloadModelIfNeeded(new DownloadConditions.Builder().build())
                .addOnSuccessListener(v -> tr.translate(text)
                        .addOnSuccessListener(out -> cb.done(true, out))
                        .addOnFailureListener(e -> cb.done(false, String.valueOf(e.getMessage()))))
                .addOnFailureListener(e -> cb.done(false, "Pakej bahasa belum dimuat turun (perlu internet sekali)"));
    }

    void download(String lang, Cb cb) {
        String l = TranslateLanguage.fromLanguageTag(lang);
        if (l == null) { cb.done(false, "\"tidak disokong\""); return; }
        RemoteModelManager.getInstance()
                .download(new TranslateRemoteModel.Builder(l).build(), new DownloadConditions.Builder().build())
                .addOnSuccessListener(v -> cb.done(true, "true"))
                .addOnFailureListener(e -> cb.done(false, org.json.JSONObject.quote(String.valueOf(e.getMessage()))));
    }

    void close() { for (Translator t : cache.values()) t.close(); cache.clear(); }
}
