package app.lifehabits;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.service.notification.StatusBarNotification;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Reminders the phone keeps by itself, so they come even when Life is closed. The site hands
 * over the next couple of days each time it opens; each one is an alarm that shows a
 * notification with a button ("Done", "+1 glass") that logs without opening the app. "Later"
 * puts one off: it moves to a list of its own, so a new hand-over from the site keeps it.
 */
final class LifeReminders {

    static final String CHANNEL = "life_reminders";
    static final String PREFS = "life_reminders";
    static final int MAX = 40;
    private static final long MINUTE = 60_000L;
    private static final long DAY = 24 * 60 * MINUTE;
    /** With less than this left before bedtime, a put-off reminder waits for the morning. */
    private static final long ROOM = 10 * MINUTE;

    private LifeReminders() {}

    static void ensureChannel(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, context.getString(R.string.reminders_channel), NotificationManager.IMPORTANCE_DEFAULT);
        nm.createNotificationChannel(ch);
    }

    /**
     * Replaces every alarm with this list: [{id, at, title, body, kind, habitId?, day, later...}].
     * `open` names what still waits for an answer. Whatever isn't in it was ticked or taken away
     * inside Life, so it doesn't come back and leaves the shade. Without it nothing is dropped.
     */
    static synchronized void replace(Context context, JSONArray items, JSONArray open) {
        cancelAll(context);
        JSONArray kept = new JSONArray();
        Set<String> ahead = new HashSet<>();
        long now = System.currentTimeMillis();
        for (int i = 0; i < items.length() && kept.length() < MAX; i++) {
            JSONObject it = items.optJSONObject(i);
            if (it == null || it.optLong("at", 0) <= now) continue;
            if (arm(context, it, ReminderReceiver.ACTION_FIRE)) {
                kept.put(it);
                ahead.add(it.optString("id"));
            }
        }
        prefs(context).edit().putString("items", kept.toString()).apply();

        Set<String> waiting = null;
        if (open != null) {
            waiting = new HashSet<>();
            for (int i = 0; i < open.length(); i++) waiting.add(open.optString(i));
        }
        JSONArray off = read(context, "later");
        JSONArray stay = new JSONArray();
        for (int i = 0; i < off.length(); i++) {
            JSONObject it = off.optJSONObject(i);
            if (it == null) continue;
            String id = it.optString("id");
            // A new time for the same reminder takes the place of the one that was put off.
            if (ahead.contains(id) || (waiting != null && !waiting.contains(id))) cancel(context, it, ReminderReceiver.ACTION_BACK);
            else if (arm(context, it, ReminderReceiver.ACTION_BACK)) stay.put(it);
        }
        prefs(context).edit().putString("later", stay.toString()).commit();
        if (waiting != null) clearAnswered(context, waiting);
    }

    /** Takes habit reminders out of the shade once they are ticked in Life. */
    private static void clearAnswered(Context context, Set<String> waiting) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (StatusBarNotification n : nm.getActiveNotifications()) {
            String id = n.getNotification().extras.getString("life_reminder");
            if (id != null && !waiting.contains(id)) nm.cancel(n.getTag(), n.getId());
        }
    }

    /** After a restart or an update, alarms are gone: arm the ones still ahead again. */
    static synchronized void rearm(Context context) {
        long now = System.currentTimeMillis();
        JSONArray items = read(context, "items");
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it != null && it.optLong("at", 0) > now) arm(context, it, ReminderReceiver.ACTION_FIRE);
        }
        // One that was put off was asked for, so it still comes if its time passed while the phone was off.
        JSONArray off = read(context, "later");
        for (int i = 0; i < off.length(); i++) {
            JSONObject it = off.optJSONObject(i);
            if (it == null) continue;
            try {
                if (it.optLong("at", 0) <= now) it.put("at", when(now, 0, it.optLong("laterBy"), it.optLong("laterNext")));
            } catch (JSONException ignored) {
                // Keeps the time it had: it comes at once.
            }
            arm(context, it, ReminderReceiver.ACTION_BACK);
        }
        prefs(context).edit().putString("later", off.toString()).commit();
    }

    /** "Later": the same reminder again after its wait, once. */
    static synchronized void putOff(Context context, JSONObject it) {
        String id = it.optString("id");
        if (id.isEmpty()) return;
        forget(context, id);
        long now = System.currentTimeMillis();
        long wake = it.optLong("laterNext");
        long at = when(now, Math.max(1, it.optInt("laterMin", 60)) * MINUTE, it.optLong("laterBy"), wake);
        try {
            it.put("at", at);
            it.put("body", it.optString((at - wake) % DAY == 0 ? "laterMorning" : "laterBody", it.optString("body")));
        } catch (JSONException e) {
            return;
        }
        JSONArray off = read(context, "later");
        off.put(it);
        prefs(context).edit().putString("later", off.toString()).commit();
        arm(context, it, ReminderReceiver.ACTION_BACK);
    }

    /** Takes a reminder off the put-off list with its alarm. Says whether it was there. */
    static synchronized boolean forget(Context context, String id) {
        JSONArray off = read(context, "later");
        JSONArray stay = new JSONArray();
        boolean was = false;
        for (int i = 0; i < off.length(); i++) {
            JSONObject it = off.optJSONObject(i);
            if (it == null) continue;
            if (it.optString("id").equals(id)) {
                was = true;
                cancel(context, it, ReminderReceiver.ACTION_BACK);
            } else stay.put(it);
        }
        if (was) prefs(context).edit().putString("later", stay.toString()).commit();
        return was;
    }

    /**
     * When a reminder put off now comes back: after its wait, but never during the night. If the wait
     * ends in the night it comes at bedtime, or in the morning when bedtime is here or past. The night
     * from `bed` to `wake` repeats every day, for a reminder that lay in the shade for longer.
     */
    static long when(long now, long wait, long bed, long wake) {
        long at = now + wait;
        if (bed <= 0 || wake <= bed) return at;
        long days = now < wake ? 0 : (now - wake) / DAY + 1;
        bed += days * DAY;
        wake += days * DAY;
        if (at <= bed || at >= wake) return at;
        return bed - now >= ROOM ? bed : wake;
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static JSONArray read(Context context, String list) {
        try {
            return new JSONArray(prefs(context).getString(list, "[]"));
        } catch (JSONException e) {
            return new JSONArray();
        }
    }

    private static void cancelAll(Context context) {
        JSONArray items = read(context, "items");
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.optJSONObject(i);
            if (it != null) cancel(context, it, ReminderReceiver.ACTION_FIRE);
        }
    }

    private static void cancel(Context context, JSONObject it, String action) {
        AlarmManager am = context.getSystemService(AlarmManager.class);
        PendingIntent pi = PendingIntent.getBroadcast(context, code(it.optString("id")), fireIntent(context, it, action), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (am == null || pi == null) return;
        am.cancel(pi);
        pi.cancel();
    }

    /** The first time (FIRE) and the return of one put off (BACK) are separate alarms for the same reminder. */
    private static boolean arm(Context context, JSONObject it, String action) {
        AlarmManager am = context.getSystemService(AlarmManager.class);
        String id = it.optString("id", "");
        if (am == null || id.isEmpty()) return false;
        PendingIntent pi = PendingIntent.getBroadcast(context, code(id), fireIntent(context, it, action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        // Not exact: Android may shift it by a few minutes to save battery, which is fine for a reminder.
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, it.optLong("at"), pi);
        return true;
    }

    private static final String[] TEXTS = { "id", "title", "body", "kind", "habitId", "day", "button", "later", "laterBody", "laterMorning" };
    private static final String[] NUMBERS = { "laterMin", "laterBy", "laterNext" };

    static Intent fireIntent(Context context, JSONObject it, String action) {
        Intent i = new Intent(context, ReminderReceiver.class).setAction(action);
        for (String k : TEXTS) i.putExtra(k, it.optString(k));
        for (String k : NUMBERS) i.putExtra(k, it.optLong(k));
        return i;
    }

    /** The reminder an intent carries, to keep it for later. */
    static JSONObject fromIntent(Intent intent) {
        JSONObject it = new JSONObject();
        try {
            for (String k : TEXTS) it.put(k, intent.getStringExtra(k) == null ? "" : intent.getStringExtra(k));
            for (String k : NUMBERS) it.put(k, intent.getLongExtra(k, 0));
        } catch (JSONException ignored) {
            // Plain texts and numbers always fit.
        }
        return it;
    }

    static int code(String id) {
        return 1000 + (id.hashCode() & 0x3fffffff) % 1000000;
    }
}
