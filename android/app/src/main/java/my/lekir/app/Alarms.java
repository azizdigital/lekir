package my.lekir.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.util.Iterator;

/** Alarm & reminder yang tetap berbunyi walaupun app ditutup. Disimpan supaya dijadual semula selepas phone dihidupkan. */
final class Alarms {
    static final String CHANNEL = "lekir_alarm";
    private Alarms() {}

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("lekir_alarms", Context.MODE_PRIVATE); }

    static void schedule(Context c, String id, long at, String title, String body, boolean ring) {
        if (at <= System.currentTimeMillis()) return;
        try {
            prefs(c).edit().putString(id, new JSONObject().put("at", at).put("title", title).put("body", body).put("ring", ring).toString()).apply();
        } catch (Exception ignored) {}
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = pending(c, id, title, body, ring);
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void cancel(Context c, String id) {
        prefs(c).edit().remove(id).apply();
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pending(c, id, "", "", false));
    }

    static void rescheduleAll(Context c) {
        SharedPreferences p = prefs(c);
        for (Iterator<String> it = p.getAll().keySet().iterator(); it.hasNext(); ) {
            String id = it.next();
            try {
                JSONObject o = new JSONObject(p.getString(id, "{}"));
                long at = o.getLong("at");
                if (at > System.currentTimeMillis()) schedule(c, id, at, o.optString("title"), o.optString("body"), o.optBoolean("ring"));
                else p.edit().remove(id).apply();
            } catch (Exception ignored) {}
        }
    }

    static void forget(Context c, String id) { prefs(c).edit().remove(id).apply(); }

    private static PendingIntent pending(Context c, String id, String title, String body, boolean ring) {
        Intent i = new Intent(c, AlarmReceiver.class).setAction("lekir.ALARM." + id)
                .putExtra("id", id).putExtra("title", title).putExtra("body", body).putExtra("ring", ring);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Alarm & peringatan Lekir", NotificationManager.IMPORTANCE_HIGH);
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }
    }
}
