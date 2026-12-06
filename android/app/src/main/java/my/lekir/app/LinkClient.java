package my.lekir.app;

import java.security.MessageDigest;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

/** Sambungan ke Lekir Hub: WebSocket berenkripsi (wss), sijil hub dipin ikut cap jari SHA-256 dari QR. */
class LinkClient {
    private final MainActivity act;
    private WebSocket ws;
    private int attempt = 0;
    private volatile boolean open = false, closedByUser = false;
    private volatile boolean pinFailed = false;

    LinkClient(MainActivity act) { this.act = act; }

    synchronized void connect(String[] urls, String fingerprint, String token, String deviceId, String deviceName) {
        closeSocket();
        closedByUser = false; attempt++; pinFailed = false;   // set sekali: ralat pin pada mana-mana URL dilaporkan
        final int my = attempt;
        final String fp = fingerprint.replace(":", "").toLowerCase(Locale.ROOT);
        final OkHttpClient client = pinnedClient(fp);
        tryUrl(client, urls, 0, token, deviceId, deviceName, my);
    }

    private void tryUrl(OkHttpClient client, String[] urls, int idx, String token, String deviceId, String deviceName, int my) {
        if (my != attempt || closedByUser) return;
        if (idx >= urls.length) { act.callJs("onLink", pinFailed ? "error" : "close", pinFailed ? "pin" : "unreachable"); return; }
        String base = urls[idx];
        String url = base + (base.contains("?") ? "&" : "?") + "token=" + token + "&device=" + deviceId;
        /* nama phone bukan ASCII (contoh emoji / tulisan Jawi) dilarang dalam pengepala HTTP: kodkan */
        String dn; try { dn = java.net.URLEncoder.encode(deviceName == null ? "" : deviceName, "UTF-8"); } catch (Exception e) { dn = ""; }
        Request req = new Request.Builder().url(url).header("x-lekir-token", token).header("x-lekir-device", dn).build();
        client.newWebSocket(req, new WebSocketListener() {
            @Override public void onOpen(WebSocket webSocket, Response response) {
                if (my != attempt) { webSocket.close(1000, "stale"); return; }
                ws = webSocket; open = true;
                act.callJs("onLink", "open", "");
            }
            @Override public void onMessage(WebSocket webSocket, String text) { if (my == attempt) act.callJs("onLink", "message", text); }
            @Override public void onClosing(WebSocket webSocket, int code, String reason) { webSocket.close(1000, null); }
            @Override public void onClosed(WebSocket webSocket, int code, String reason) {
                if (my == attempt && open) { open = false; ws = null; act.callJs("onLink", "close", reason == null ? "" : reason); }
            }
            @Override public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                if (my != attempt) return;
                if (open) { open = false; ws = null; act.callJs("onLink", "close", "drop"); return; }
                tryUrl(client, urls, idx + 1, token, deviceId, deviceName, my);
            }
        });
    }

    void send(String msg) { WebSocket w = ws; if (w != null) w.send(msg); }

    synchronized void close() { closedByUser = true; attempt++; closeSocket(); }

    private void closeSocket() {
        WebSocket w = ws; ws = null; open = false;
        if (w != null) { try { w.close(1000, "bye"); } catch (Exception ignored) {} }
    }

    private OkHttpClient pinnedClient(final String fp) {
        try {
            X509TrustManager tm = new X509TrustManager() {
                @Override public void checkClientTrusted(X509Certificate[] chain, String authType) throws CertificateException { throw new CertificateException("no client"); }
                @Override public void checkServerTrusted(X509Certificate[] chain, String authType) throws CertificateException {
                    if (chain == null || chain.length == 0) throw new CertificateException("empty");
                    try {
                        byte[] d = MessageDigest.getInstance("SHA-256").digest(chain[0].getEncoded());
                        StringBuilder sb = new StringBuilder(); for (byte b : d) sb.append(String.format("%02x", b));
                        if (!sb.toString().equals(fp)) { pinFailed = true; throw new CertificateException("pin mismatch"); }
                    } catch (CertificateException e) { throw e; } catch (Exception e) { throw new CertificateException(e); }
                }
                @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            };
            SSLContext ctx = SSLContext.getInstance("TLS");
            ctx.init(null, new TrustManager[]{tm}, null);
            return new OkHttpClient.Builder()
                    .sslSocketFactory(ctx.getSocketFactory(), tm)
                    .hostnameVerifier((h, s) -> true) /* alamat IP; keselamatan datang dari pin sijil */
                    .connectTimeout(6, TimeUnit.SECONDS)
                    .pingInterval(20, TimeUnit.SECONDS)
                    .build();
        } catch (Exception e) { throw new RuntimeException(e); }
    }
}
