package app.lifehabits;

import android.content.Context;
import android.content.SharedPreferences;
import java.time.LocalDate;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Logs made outside the app (a widget tap, a button on a reminder) wait here until the site
 * takes them. Only water counts and "done" marks, nothing else.
 */
final class QuickStore {

    static final String PREFS = "life_quick";
    private static final int MAX = 200;

    private QuickStore() {}

    static String today() {
        return LocalDate.now().toString();
    }

    static synchronized void addWater(Context context, String day) {
        JSONObject log = new JSONObject();
        try {
            log.put("kind", "water");
            log.put("day", day);
            log.put("n", 1);
        } catch (JSONException e) {
            return;
        }
        add(context, log);
    }

    static synchronized void addDone(Context context, String habitId, String day) {
        if (habitId == null || habitId.isEmpty() || habitId.length() > 80) return;
        JSONObject log = new JSONObject();
        try {
            log.put("kind", "habit");
            log.put("day", day);
            log.put("habitId", habitId);
        } catch (JSONException e) {
            return;
        }
        add(context, log);
    }

    static synchronized void addReply(Context context, String id, String text) {
        if (text == null) return;
        String clean = text.trim();
        if (clean.isEmpty()) return;
        if (clean.length() > 2000) clean = clean.substring(0, 2000);
        JSONObject log = new JSONObject();
        try {
            log.put("kind", "reply");
            log.put("id", id); // the same one a direct send used, so it can never arrive twice
            log.put("day", today());
            log.put("text", clean);
        } catch (JSONException e) {
            return;
        }
        add(context, log);
    }

    private static void add(Context context, JSONObject log) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSONArray queue;
        try {
            queue = new JSONArray(p.getString("queue", "[]"));
        } catch (JSONException e) {
            queue = new JSONArray();
        }
        if (queue.length() >= MAX) return;
        queue.put(log);
        p.edit().putString("queue", queue.toString()).commit();
        WidgetPlugin.pokeLive();
    }

    /** Everything waiting, and the queue emptied. */
    static synchronized String take(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String all = p.getString("queue", "[]");
        p.edit().putString("queue", "[]").commit();
        return all;
    }
}
