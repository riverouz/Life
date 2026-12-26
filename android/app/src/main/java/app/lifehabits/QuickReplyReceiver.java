package app.lifehabits;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * A reply typed into a chat notification. It is sent at once with the pass the push brought; with no
 * signal it waits in QuickStore until Life is next opened, and the notification says so.
 */
public class QuickReplyReceiver extends BroadcastReceiver {

    static final String KEY_REPLY = "life_quick_reply";
    static final String EXTRA_TOKEN = "token";
    static final String EXTRA_URL = "url";

    @Override
    public void onReceive(Context context, Intent intent) {
        Bundle input = RemoteInput.getResultsFromIntent(intent);
        if (input == null) return;
        CharSequence text = input.getCharSequence(KEY_REPLY);
        if (text == null || text.toString().trim().isEmpty()) return;
        String clean = text.toString().trim();
        String token = intent.getStringExtra(EXTRA_TOKEN);
        String url = intent.getStringExtra(EXTRA_URL);
        Context app = context.getApplicationContext();
        PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                deliver(app, url, token, clean);
            } finally {
                if (pending != null) pending.finish();
            }
        }, "life-reply").start();
    }

    /** The pass only ever goes to Life's kind of server, over https. */
    static boolean allowed(String url) {
        return url != null && url.matches("https://[a-z0-9]{10,40}\\.supabase\\.co/functions/v1/duo-reply");
    }

    static void deliver(Context context, String url, String token, String text) {
        String id = UUID.randomUUID().toString();
        if (allowed(url) && token != null && !token.isEmpty() && send(url, token, id, text)) {
            NotificationManagerCompat.from(context).cancel("duo-chat", 7);
        } else {
            QuickStore.addReply(context, id, text);
            waiting(context);
        }
    }

    static boolean send(String url, String token, String id, String text) {
        HttpURLConnection c = null;
        try {
            byte[] body = new JSONObject().put("token", token).put("id", id).put("text", text).toString().getBytes(StandardCharsets.UTF_8);
            c = (HttpURLConnection) new URL(url).openConnection();
            // Android gives a receiver about ten seconds.
            c.setConnectTimeout(4000);
            c.setReadTimeout(5000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("content-type", "application/json");
            try (OutputStream out = c.getOutputStream()) {
                out.write(body);
            }
            return c.getResponseCode() == 200;
        } catch (IOException | JSONException | RuntimeException e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static void waiting(Context context) {
        UsPushService.ensureChannel(context);
        boolean ar = "ar".equals(context.getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE).getString("lang", "en"));
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, UsPushService.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_life)
            .setContentTitle(ar ? "لم يُرسل الرد بعد" : "Reply not sent yet")
            .setContentText(ar ? "ردك محفوظ، ويُرسل عند فتح Life" : "It is saved and goes out when you open Life")
            .setAutoCancel(true)
            .setContentIntent(CountdownWidget.open(context, "/?go=chat", 7));
        try {
            NotificationManagerCompat.from(context).notify("duo-chat", 7, b.build());
        } catch (SecurityException e) {
            // Notifications aren't allowed; the reply is still saved.
        }
    }
}
