package my.lekir.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Lekir: satu WebView skrin penuh yang memuatkan app web dari dalam APK, ditambah bridge native. */
public class MainActivity extends Activity {
    static volatile MainActivity current;
    static volatile boolean inForeground = false;

    WebView web;
    Bridge bridge;
    AudioRoute route;
    private PermissionRequest pendingWebPermission;
    private ValueCallback<Uri[]> fileCallback;
    private String pendingAlarmId;
    private boolean pendingVoice = false;
    private boolean pageLoaded = false;
    private static final int REQ_PERMS = 41, REQ_FILE = 42;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = this;
        /* perekod ranap: simpan sebab app tutup sendiri, ditunjuk dalam log diagnostik bila dibuka semula */
        final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        if (!(prev instanceof CrashSaver)) Thread.setDefaultUncaughtExceptionHandler(new CrashSaver(getApplicationContext(), prev));
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        immersive();

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                if (request.isForMainFrame()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                    return true;
                }
                return false;
            }
            /* paparan Lekir mati (kehabisan memori / ranap): buka semula, jangan biar skrin beku */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                android.util.Log.w("Lekir", "WebView renderer mati, crash=" + (detail != null && detail.didCrash()));
                getSharedPreferences("lekir", MODE_PRIVATE).edit().putString("lastCrash", (detail != null && detail.didCrash() ? "ranap" : "dibunuh sistem (memori)") + " @ " + new java.util.Date()).apply();
                /* WebView yang renderernya mati TIDAK boleh digunakan lagi (boleh ranapkan app): buang dahulu, baru buka semula */
                if (web == view) { android.view.ViewGroup p = (android.view.ViewGroup) web.getParent(); if (p != null) p.removeView(web); web.destroy(); web = null; }
                recreate();
                return true;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                pageLoaded = true;
                if (pendingAlarmId != null) { callJs("onAlarm", pendingAlarmId); pendingAlarmId = null; }
                if (pendingVoice) { pendingVoice = false; web.postDelayed(() -> callJs("onEarbud", "voice", "start"), 4000); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    /* hanya kebenaran yang DIMINTA (mic sahaja untuk Mod Live; dulu kamera pun diwajibkan) */
                    List<String> need = new ArrayList<>();
                    for (String r : request.getResources()) {
                        if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !hasPerm(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !hasPerm(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
                    }
                    if (need.isEmpty()) { request.grant(request.getResources()); return; }
                    if (pendingWebPermission != null) pendingWebPermission.deny();   // jangan biar permintaan lama tergantung
                    pendingWebPermission = request;
                    requestPermissions(need.toArray(new String[0]), REQ_PERMS);
                });
            }
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try { startActivityForResult(params.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCallback = null; return false; }
                return true;
            }
        });

        /* pengawal: jika JavaScript Lekir beku lebih 10 s, tamatkan renderer (onRenderProcessGone akan buka semula) */
        if (Build.VERSION.SDK_INT >= 29) {
            web.setWebViewRenderProcessClient(new android.webkit.WebViewRenderProcessClient() {
                long since = 0;
                @Override public void onRenderProcessUnresponsive(WebView v, android.webkit.WebViewRenderProcess p) {
                    long now = System.currentTimeMillis();
                    if (since == 0) since = now;
                    else if (now - since > 10000 && p != null) {
                        getSharedPreferences("lekir", MODE_PRIVATE).edit().putString("lastCrash", "beku >10 s @ " + new java.util.Date()).apply();
                        p.terminate();
                    }
                }
                @Override public void onRenderProcessResponsive(WebView v, android.webkit.WebViewRenderProcess p) { since = 0; }
            });
        }
        bridge = new Bridge(this);
        route = new AudioRoute(this);
        web.addJavascriptInterface(bridge, "AndroidBridge");
        askPermissions();
        handleIntent(getIntent());
        web.loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
    }

    /* ---------- kebenaran ---------- */
    boolean hasPerm(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    void askPermissions() {
        List<String> need = new ArrayList<>();
        if (!hasPerm(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
        if (!hasPerm(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
        if (Build.VERSION.SDK_INT >= 33 && !hasPerm(Manifest.permission.POST_NOTIFICATIONS)) need.add(Manifest.permission.POST_NOTIFICATIONS);
        if (Build.VERSION.SDK_INT >= 31 && !hasPerm(Manifest.permission.BLUETOOTH_CONNECT)) need.add(Manifest.permission.BLUETOOTH_CONNECT);   // earbud
        if (!need.isEmpty()) requestPermissions(need.toArray(new String[0]), REQ_PERMS);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (route != null) route.refresh();
        if (pendingWebPermission != null) {
            List<String> ok = new ArrayList<>();
            for (String r : pendingWebPermission.getResources()) {
                if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && hasPerm(Manifest.permission.RECORD_AUDIO)) ok.add(r);
                if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && hasPerm(Manifest.permission.CAMERA)) ok.add(r);
            }
            if (ok.isEmpty()) pendingWebPermission.deny(); else pendingWebPermission.grant(ok.toArray(new String[0]));
            pendingWebPermission = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    /* ---------- alarm dari notifikasi ---------- */
    @Override
    protected void onNewIntent(Intent intent) { super.onNewIntent(intent); handleIntent(intent); }

    void handleIntent(Intent intent) {
        if (intent == null) return;
        /* butang pembantu earbud (tekan lama / ketik dua kali) → Android hantar VOICE_COMMAND */
        if (Intent.ACTION_VOICE_COMMAND.equals(intent.getAction()) || "android.speech.action.VOICE_SEARCH_HANDS_FREE".equals(intent.getAction())) {
            if (pageLoaded) callJs("onEarbud", "voice", intent.getAction()); else pendingVoice = true;
            return;
        }
        String id = intent.getStringExtra("alarmId");
        if (id == null) return;
        if (pageLoaded) callJs("onAlarm", id); else pendingAlarmId = id;
    }

    /* ---------- panggil JS: LekirNative.<fn>(args...) ---------- */
    void callJs(String fn, Object... args) {
        StringBuilder sb = new StringBuilder("window.LekirNative&&LekirNative.").append(fn).append("&&LekirNative.").append(fn).append("(");
        for (int i = 0; i < args.length; i++) {
            if (i > 0) sb.append(',');
            Object a = args[i];
            if (a == null) sb.append("null");
            else if (a instanceof Number || a instanceof Boolean) sb.append(a.toString());
            else sb.append(JSONObject.quote(a.toString()));
        }
        sb.append(");");
        final String js = sb.toString();
        runOnUiThread(() -> { if (web != null && !isDestroyed()) web.evaluateJavascript(js, null); });
    }

    /* ---------- skrin ---------- */
    void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) { super.onWindowFocusChanged(hasFocus); if (hasFocus) immersive(); }

    @Override
    protected void onStart() { super.onStart(); if (route != null) route.setForeground(true); }

    @Override
    protected void onStop() { if (route != null) route.setForeground(false); super.onStop(); }

    @Override
    protected void onResume() { super.onResume(); inForeground = true; current = this; if (web != null) web.onResume(); callJs("onResume"); }

    @Override
    protected void onPause() { inForeground = false; callJs("onPause"); if (web != null) web.onPause(); super.onPause(); }

    @Override
    protected void onDestroy() {
        if (bridge != null) bridge.shutdown();
        if (route != null) { route.shutdown(); route = null; }
        if (current == this) current = null;
        if (web != null) { try { web.removeJavascriptInterface("AndroidBridge"); web.destroy(); } catch (Exception ignored) {} web = null; }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("(window.LekirNative&&LekirNative.onBack)?LekirNative.onBack():false", v -> {
            if (!"true".equals(v)) moveTaskToBack(true);
        });
    }
}
