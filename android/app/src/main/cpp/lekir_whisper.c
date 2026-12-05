// Lekir · jambatan JNI ke whisper.cpp (transkrip mesyuarat offline di phone).
// Dipanggil oleh my.lekir.app.WhisperNative. Teks dipulangkan sebagai bait UTF-8:
// satu baris setiap segmen "t0_ms<TAB>t1_ms<TAB>teks\n" (Java menyahkod dengan selamat).
#include <jni.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <stdbool.h>
#ifdef __ANDROID__
#include <android/log.h>
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, "LekirWhisper", __VA_ARGS__)
#else
#include <stdio.h>
#define LOGI(...) fprintf(stderr, __VA_ARGS__)
#endif
#include "whisper.h"

static volatile int g_abort = 0;
static bool lekir_abort_cb(void *user_data) { (void) user_data; return g_abort != 0; }

JNIEXPORT jlong JNICALL Java_my_lekir_app_WhisperNative_init(JNIEnv *env, jclass cls, jstring path) {
    (void) cls;
    const char *p = (*env)->GetStringUTFChars(env, path, NULL);
    struct whisper_context_params cp = whisper_context_default_params();
    cp.use_gpu = false;
    struct whisper_context *ctx = whisper_init_from_file_with_params(p, cp);
    LOGI("init %s -> %p", p, (void *) ctx);
    (*env)->ReleaseStringUTFChars(env, path, p);
    return (jlong) (intptr_t) ctx;
}

JNIEXPORT void JNICALL Java_my_lekir_app_WhisperNative_free(JNIEnv *env, jclass cls, jlong ctx) {
    (void) env; (void) cls;
    if (ctx) whisper_free((struct whisper_context *) (intptr_t) ctx);
}

JNIEXPORT void JNICALL Java_my_lekir_app_WhisperNative_abort(JNIEnv *env, jclass cls, jboolean on) {
    (void) env; (void) cls;
    g_abort = on ? 1 : 0;
}

JNIEXPORT jstring JNICALL Java_my_lekir_app_WhisperNative_systemInfo(JNIEnv *env, jclass cls) {
    (void) cls;
    return (*env)->NewStringUTF(env, whisper_print_system_info());
}

JNIEXPORT jbyteArray JNICALL Java_my_lekir_app_WhisperNative_transcribe(
        JNIEnv *env, jclass cls, jlong ctxp, jfloatArray audio, jint threads,
        jstring jlang, jstring jprompt, jboolean keepContext) {
    (void) cls;
    struct whisper_context *ctx = (struct whisper_context *) (intptr_t) ctxp;
    if (!ctx) return NULL;

    const char *lang = (*env)->GetStringUTFChars(env, jlang, NULL);
    const char *prompt = jprompt ? (*env)->GetStringUTFChars(env, jprompt, NULL) : NULL;
    jfloat *data = (*env)->GetFloatArrayElements(env, audio, NULL);
    const jsize n = (*env)->GetArrayLength(env, audio);

    struct whisper_full_params pr = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    pr.print_realtime = false;
    pr.print_progress = false;
    pr.print_timestamps = false;
    pr.print_special = false;
    pr.translate = false;
    pr.language = (lang && lang[0]) ? lang : "auto";
    pr.n_threads = threads > 0 ? threads : 4;
    pr.no_context = keepContext ? false : true;
    pr.single_segment = false;
    pr.suppress_blank = true;
    pr.initial_prompt = (prompt && prompt[0]) ? prompt : NULL;
    pr.abort_callback = lekir_abort_cb;
    pr.abort_callback_user_data = NULL;

    g_abort = 0;
    int rc = whisper_full(ctx, pr, data, n);
#ifdef LEKIR_TIMINGS
    whisper_print_timings(ctx); whisper_reset_timings(ctx);
#endif
    (*env)->ReleaseFloatArrayElements(env, audio, data, JNI_ABORT);

    size_t cap = 4096, len = 0;
    char *out = (char *) malloc(cap);
    if (!out) goto done_null;
    out[0] = 0;
    if (rc == 0) {
        const int ns = whisper_full_n_segments(ctx);
        for (int i = 0; i < ns; i++) {
            const char *txt = whisper_full_get_segment_text(ctx, i);
            const long long t0 = (long long) whisper_full_get_segment_t0(ctx, i) * 10;  // sentisaat -> ms
            const long long t1 = (long long) whisper_full_get_segment_t1(ctx, i) * 10;
            const size_t tl = txt ? strlen(txt) : 0;
            const size_t need = len + tl + 64;
            if (need > cap) {
                while (cap < need) cap *= 2;
                char *nb = (char *) realloc(out, cap);
                if (!nb) { free(out); goto done_null; }
                out = nb;
            }
            len += (size_t) snprintf(out + len, cap - len, "%lld\t%lld\t", t0, t1);
            for (size_t k = 0; k < tl; k++) {
                char c = txt[k];
                out[len++] = (c == '\t' || c == '\n' || c == '\r') ? ' ' : c;
            }
            out[len++] = '\n';
        }
    } else {
        LOGI("whisper_full rc=%d", rc);
    }
    jbyteArray res = (*env)->NewByteArray(env, (jsize) len);
    if (res && len) (*env)->SetByteArrayRegion(env, res, 0, (jsize) len, (const jbyte *) out);
    free(out);
    (*env)->ReleaseStringUTFChars(env, jlang, lang);
    if (prompt) (*env)->ReleaseStringUTFChars(env, jprompt, prompt);
    return rc == 0 ? res : NULL;

done_null:
    (*env)->ReleaseStringUTFChars(env, jlang, lang);
    if (prompt) (*env)->ReleaseStringUTFChars(env, jprompt, prompt);
    return NULL;
}
