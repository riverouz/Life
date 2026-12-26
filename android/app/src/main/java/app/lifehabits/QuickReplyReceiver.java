package app.lifehabits;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;
import org.json.JSONArray;
import org.json.JSONObject;

/** Captures Android inline notification reply text and stores it in local SharedPreferences until the app opens. */
public class QuickReplyReceiver extends BroadcastReceiver {

    static final String KEY_REPLY = "life_quick_reply";

    @Override
    public void onReceive(Context context, Intent intent) {
        Bundle input = RemoteInput.getResultsFromIntent(intent);
        if (input == null) return;
        CharSequence text = input.getCharSequence(KEY_REPLY);
        if (text == null || text.toString().trim().isEmpty()) return;
        String clean = text.toString().trim();
        SharedPreferences p = context.getSharedPreferences(QuickStore.PREFS, Context.MODE_PRIVATE);
        try {
            JSONArray q = new JSONArray(p.getString("replies", "[]"));
            q.put(new JSONObject().put("text", clean).put("at", System.currentTimeMillis()));
            p.edit().putString("replies", q.toString()).apply();
        } catch (Exception ignored) {
        }
        NotificationManagerCompat.from(context).cancel("duo-chat", 7);
    }
}
