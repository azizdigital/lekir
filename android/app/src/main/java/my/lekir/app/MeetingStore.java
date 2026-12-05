package my.lekir.app;

import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;

/** Lekir · audio mesyuarat disimpan terus dalam fail app (PCM16 16 kHz mono), bukan dalam memori WebView.
 *  Fail dipadam hanya selepas Hub PC mengesahkan ia sudah disimpan (atau pemilik memadamnya). */
class MeetingStore {
    private final File dir;
    MeetingStore(MainActivity act) { dir = new File(act.getFilesDir(), "meetings"); if (!dir.exists()) dir.mkdirs(); }

    private File f(String id) { return new File(dir, id.replaceAll("[^A-Za-z0-9._-]", "_") + ".pcm"); }
    File file(String id) { return f(id); }

    synchronized boolean open(String id) {
        try { new FileOutputStream(f(id), false).close(); return true; } catch (Exception e) { return false; }
    }
    synchronized boolean append(String id, String b64) {
        try (FileOutputStream o = new FileOutputStream(f(id), true)) { o.write(Base64.decode(b64, Base64.NO_WRAP)); return true; }
        catch (Exception e) { return false; }
    }
    long size(String id) { File x = f(id); return x.exists() ? x.length() : -1; }
    synchronized String read(String id, long offset, int len) {
        try (RandomAccessFile r = new RandomAccessFile(f(id), "r")) {
            long remain = r.length() - offset; if (remain <= 0) return "";
            byte[] b = new byte[(int) Math.min(len, remain)];
            r.seek(offset); r.readFully(b);
            return Base64.encodeToString(b, Base64.NO_WRAP);
        } catch (Exception e) { return null; }
    }
    synchronized boolean delete(String id) { return f(id).delete(); }
    String list() {
        JSONArray a = new JSONArray();
        File[] fs = dir.listFiles();
        if (fs != null) for (File x : fs) {
            try { a.put(new JSONObject().put("id", x.getName().replaceAll("\\.pcm$", "")).put("bytes", x.length()).put("modified", x.lastModified())); } catch (Exception ignored) {}
        }
        return a.toString();
    }
}
