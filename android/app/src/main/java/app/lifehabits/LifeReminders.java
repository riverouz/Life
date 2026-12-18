package app.lifehabits;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Reminders the phone keeps by itself, so they come even when Life is closed. The site hands
 * over the next couple of days each time it opens; each one is an alarm that shows a
 * notification with a button ("Done", "+1 glass") that logs without opening the app.
 */
final class LifeReminders {

    static final String CHANNEL = "life_reminders";
    static final String PREFS = "life_reminders";
    static final int MAX = 40;

    private LifeReminders() {}

    static void ensureChannel(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, context.getString(R.string.reminders_channel), NotificationManager.IMPORTANCE_DEFAULT);
        nm.createNotificationChannel(ch);
    }

    /** Replaces every alarm with this list: [{id, at, title, body, kind, habitId?, day}]. */
    static void replace(Context context, JSONArray items) {
        cancelAll(context);
        JSONArray kept = new JSONArray();
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length() && kept.length() < MAX; i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null || it.optLong("at", 0) <= now) continue;
            if (arm(context, it)) kept.put(it);
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("items", kept.toString()).apply();
    }

    /** After a restart or an update, alarms are gone: arm the ones still ahead again. */
    static void rearm(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray items = new JSONArray(p.getString("items", "[]"));
            long now = System.currentTimeMillis();
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i);
                if (it != null && it.optLong("at", 0) > now) arm(context, it);
            }
        } catch (JSONException ignored) {
            // Nothing stored yet.
        }
    }

    private static void cancelAll(Context context) {
        AlarmManager am = context.getSystemService(AlarmManager.class);
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (am == null) return;
        try {
            JSONArray items = new JSONArray(p.getString("items", "[]"));
            for (int i = 0; i < items.length(); i++) {
                JSONObject it = items.optJSONObject(i);
                if (it == null) continue;
                PendingIntent pi = PendingIntent.getBroadcast(context, code(it.optString("id")), fireIntent(context, it), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        } catch (JSONException ignored) {
            // Nothing armed.
        }
    }

    private static boolean arm(Context context, JSONObject it) {
        AlarmManager am = context.getSystemService(AlarmManager.class);
        String id = it.optString("id", "");
        if (am == null || id.isEmpty()) return false;
        PendingIntent pi = PendingIntent.getBroadcast(context, code(id), fireIntent(context, it), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Not exact: Android may shift it by a few minutes to save battery, which is fine for a reminder.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, it.optLong("at"), pi);
        return true;
    }

    static Intent fireIntent(Context context, JSONObject it) {
        Intent i = new Intent(context, ReminderReceiver.class).setAction(ReminderReceiver.ACTION_FIRE);
        i.putExtra("id", it.optString("id"));
        i.putExtra("title", it.optString("title"));
        i.putExtra("body", it.optString("body"));
        i.putExtra("kind", it.optString("kind"));
        i.putExtra("habitId", it.optString("habitId"));
        i.putExtra("day", it.optString("day"));
        i.putExtra("button", it.optString("button"));
        return i;
    }

    static int code(String id) {
        return 1000 + (id.hashCode() & 0x3fffffff) % 1000000;
    }
}
