package app.lifehabits;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.Person;
import androidx.core.graphics.drawable.IconCompat;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.unifiedpush.android.connector.FailedReason;
import org.unifiedpush.android.connector.PushService;
import org.unifiedpush.android.connector.data.PublicKeySet;
import org.unifiedpush.android.connector.data.PushEndpoint;
import org.unifiedpush.android.connector.data.PushMessage;

/** Opens what the partner's phone sent: a notification with their face on it, and a fresh widget. */
public class UsPushService extends PushService {

    static final String CHANNEL = "life_us";
    private static final String CHAT = "duo-chat";
    private static final int ID = 7;
    private static final int KEEP = 6;

    @Override
    public void onNewEndpoint(@NonNull PushEndpoint endpoint, @NonNull String instance) {
        PublicKeySet keys = endpoint.getPubKeySet();
        if (keys == null) return;
        getSharedPreferences(DuoPush.PREFS, MODE_PRIVATE).edit().remove("failed")
            .putString("endpoint", endpoint.getUrl()).putString("p256dh", keys.getPubKey()).putString("auth", keys.getAuth()).apply();
    }

    @Override
    public void onRegistrationFailed(@NonNull FailedReason reason, @NonNull String instance) {
        // Without a network the phone asks again by itself; anything else means it can't.
        if (reason != FailedReason.NETWORK) getSharedPreferences(DuoPush.PREFS, MODE_PRIVATE).edit().putString("failed", reason.name()).apply();
    }

    @Override
    public void onUnregistered(@NonNull String instance) {
        getSharedPreferences(DuoPush.PREFS, MODE_PRIVATE).edit().remove("endpoint").apply();
    }

    @Override
    public void onMessage(@NonNull PushMessage message, @NonNull String instance) {
        if (!message.getDecrypted()) return;
        Context context = getApplicationContext();
        String text = new String(message.getContent(), StandardCharsets.UTF_8);
        // The picture may take a second to arrive, and this runs on the main thread.
        new Thread(() -> {
            try {
                take(context, new JSONObject(text));
            } catch (JSONException ignored) {
                // Not one of ours.
            }
        }, "life-us-push").start();
    }

    static void take(Context context, JSONObject m) {
        String kind = m.optString("kind");
        boolean post = kind.matches("text|photo|sticker");
        byte[] photo = m.has("photo") ? UsStore.fetch(m.optString("photo")) : null;
        if (post) {
            UsStore.prefs(context).edit().putBoolean("paired", true).putString("role", "groom".equals(m.optString("role")) ? "groom" : "bride").apply();
            UsStore.put(context, kind, m.optString("text"), m.optString("face"), m.optString("at"), photo);
            CountdownWidget.refreshAll(context);
        }
        // Life is open in front of them: the screen already shows it.
        if (!MainActivity.visible) show(context, m, photo == null ? null : UsStore.shrink(photo));
    }

    static void ensureChannel(Context context) {
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, context.getString(R.string.us_channel), NotificationManager.IMPORTANCE_HIGH);
        ch.setShowBadge(true);
        ch.enableVibration(true);
        nm.createNotificationChannel(ch); // again after a language change only renames it
    }

    private static Bitmap head(boolean bride, String face) {
        Bitmap b = Bitmap.createBitmap(192, 192, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(bride ? 0xFFFFF0C4 : 0xFFDDE8FF);
        Bean.draw(c, bride, face, 96, 214, 1.22f, false, 0);
        return b;
    }

    private static void show(Context context, JSONObject m, Bitmap photo) {
        ensureChannel(context);
        String kind = m.optString("kind");
        String title = m.optString("title", "life");
        String body = m.optString("body");
        String tag = m.optString("tag", CHAT);
        boolean bride = !"groom".equals(m.optString("role"));
        String face = m.optString("face", "");
        IconCompat icon = IconCompat.createWithAdaptiveBitmap(padded(bride, face.isEmpty() ? "happy" : face));
        NotificationCompat.Builder b = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_life)
            .setColor(bride ? Bean.SUN_DEEP : Bean.BLUE)
            .setContentTitle(title)
            .setContentText(body)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(CHAT.equals(tag) ? NotificationCompat.CATEGORY_MESSAGE : NotificationCompat.CATEGORY_SOCIAL)
            .setWhen(when(m.optString("at")))
            .setShowWhen(true)
            .setContentIntent(CountdownWidget.open(context, m.optString("url", "/?go=chat"), 100 + (tag.hashCode() & 0xffff)));

        if (photo != null) {
            b.setLargeIcon(head(bride, "happy"));
            b.setStyle(new NotificationCompat.BigPictureStyle().bigPicture(photo).bigLargeIcon((Bitmap) null).setBigContentTitle(title).setSummaryText(body));
            if (CHAT.equals(tag)) remember(context, body, when(m.optString("at")));
        } else if (CHAT.equals(tag)) {
            Person them = new Person.Builder().setName(title).setKey("them").setIcon(icon).build();
            NotificationCompat.MessagingStyle style = new NotificationCompat.MessagingStyle(new Person.Builder().setName("life").setKey("me").build());
            JSONArray all = remember(context, body, when(m.optString("at")));
            for (int i = 0; i < all.length(); i++) {
                JSONObject x = all.optJSONObject(i);
                if (x != null) style.addMessage(x.optString("b"), x.optLong("t"), them);
            }
            b.setStyle(style);
            b.setNumber(all.length());
            if ("sticker".equals(kind)) b.setLargeIcon(head(bride, face));
            androidx.core.app.RemoteInput remote = new androidx.core.app.RemoteInput.Builder(QuickReplyReceiver.KEY_REPLY)
                .setLabel("Reply")
                .build();
            android.content.Intent ri = new android.content.Intent(context, QuickReplyReceiver.class)
                .putExtra(QuickReplyReceiver.EXTRA_TOKEN, m.optString("reply"))
                .putExtra(QuickReplyReceiver.EXTRA_URL, m.optString("replyUrl"));
            int flags = android.app.PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.S ? android.app.PendingIntent.FLAG_MUTABLE : 0);
            android.app.PendingIntent pi = android.app.PendingIntent.getBroadcast(context, 9001, ri, flags);
            b.addAction(new NotificationCompat.Action.Builder(0, "Reply", pi).addRemoteInput(remote).build());
        } else {
            b.setLargeIcon(head(bride, face.isEmpty() ? "happy" : face));
            b.setStyle(new NotificationCompat.BigTextStyle().bigText(body));
        }
        try {
            NotificationManagerCompat.from(context).notify(tag, ID, b.build());
        } catch (SecurityException e) {
            // Notifications aren't allowed on this phone; the widget is still fresh.
        }
    }

    /** An adaptive icon keeps its middle two thirds, so the head is drawn smaller there. */
    private static Bitmap padded(boolean bride, String face) {
        Bitmap b = Bitmap.createBitmap(216, 216, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(bride ? 0xFFFFF0C4 : 0xFFDDE8FF);
        Bean.draw(c, bride, face, 108, 206, 0.98f, false, 0);
        return b;
    }

    /** Lines not read yet, so a second message joins the first instead of replacing it. */
    private static synchronized JSONArray remember(Context context, String body, long at) {
        SharedPreferences p = context.getSharedPreferences(DuoPush.PREFS, MODE_PRIVATE);
        JSONArray all;
        try {
            all = new JSONArray(p.getString("unread", "[]"));
            all.put(new JSONObject().put("b", body).put("t", at));
        } catch (JSONException e) {
            all = new JSONArray();
        }
        while (all.length() > KEEP) all.remove(0);
        p.edit().putString("unread", all.toString()).apply();
        return all;
    }

    /** Life is open: what was waiting has been seen. */
    static void clear(Context context) {
        context.getSharedPreferences(DuoPush.PREFS, MODE_PRIVATE).edit().remove("unread").apply();
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        if (nm == null) return;
        for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) {
            if (n.getId() == ID && n.getTag() != null && n.getTag().startsWith("duo-")) nm.cancel(n.getTag(), ID);
        }
    }

    private static long when(String at) {
        try {
            return OffsetDateTime.parse(at).toInstant().toEpochMilli();
        } catch (RuntimeException e) {
            return Instant.now().toEpochMilli();
        }
    }
}
