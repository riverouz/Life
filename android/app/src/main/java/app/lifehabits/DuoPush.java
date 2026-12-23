package app.lifehabits;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.List;
import org.unifiedpush.android.connector.UnifiedPush;

/**
 * Pushes from the partner. The phone registers with Google's push service through UnifiedPush's
 * embedded receiver, so no Firebase project is needed, and hands the site its address. What
 * arrives is encrypted for this phone alone and opened in UsPushService.
 */
@CapacitorPlugin(name = "DuoPush", permissions = @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "show"))
public class DuoPush extends Plugin {

    static final String PREFS = "life_push";
    static final String INSTANCE = "us";
    private static String pending = null;
    private static DuoPush live = null;
    /** Asked for an address since Life started. Asking again each start keeps a changed one current. */
    private static boolean asked = false;

    @Override
    public void load() {
        live = this;
    }

    /**
     * The intent Life was started with. When Android closes Life and starts it again in the same task it
     * hands over the same intent, sometimes with no saved state to tell by, and a tap answered once must
     * not open its spot a second time.
     */
    static void offerFirst(android.app.Activity life) {
        Intent intent = life.getIntent();
        String go = intent == null ? null : intent.getStringExtra("go");
        if (go == null) return;
        String tap = android.provider.Settings.Global.getInt(life.getContentResolver(), android.provider.Settings.Global.BOOT_COUNT, 0) + "/" + life.getTaskId() + go;
        SharedPreferences p = life.getSharedPreferences("life_tap", Context.MODE_PRIVATE);
        if (tap.equals(p.getString("tap", ""))) return;
        p.edit().putString("tap", tap).apply();
        offerGo(intent);
    }

    /** Where a tapped notification or the widget wants to land. Only the app's own short addresses. */
    static void offerGo(Intent intent) {
        String go = intent == null ? null : intent.getStringExtra("go");
        if (go == null || !go.matches("/\\?go=[a-z]{2,10}(&[a-z]=[A-Za-z0-9-]{1,40})?")) return;
        intent.removeExtra("go");
        pending = go;
        if (live != null) live.notifyListeners("open", new JSObject());
    }

    @PluginMethod
    public void takeOpen(PluginCall call) {
        JSObject out = new JSObject();
        if (pending != null) out.put("go", pending);
        pending = null;
        call.resolve(out);
    }

    private boolean granted() {
        // Allowed once doesn't mean still allowed: it can be switched off in Android's settings.
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled() && (Build.VERSION.SDK_INT < 33 || getPermissionState("show") == PermissionState.GRANTED);
    }

    /** on (with the address), waiting (Google hasn't answered yet) or off (this phone can't). */
    @PluginMethod
    public void register(PluginCall call) {
        String vapid = call.getString("vapid", "");
        Context context = getContext();
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject out = new JSObject();
        out.put("granted", granted());
        if (!vapid.equals(p.getString("vapid", ""))) {
            p.edit().clear().putString("vapid", vapid).apply();
            asked = false;
        }
        if (!asked) {
            asked = true;
            p.edit().remove("failed").apply();
            try {
                List<String> all = UnifiedPush.getDistributors(context);
                String own = context.getPackageName();
                String use = all.contains(own) ? own : all.isEmpty() ? null : all.get(0);
                if (use == null) {
                    out.put("state", "off");
                    call.resolve(out);
                    return;
                }
                if (!use.equals(UnifiedPush.getSavedDistributor(context))) UnifiedPush.saveDistributor(context, use);
                UnifiedPush.register(context, INSTANCE, null, vapid);
            } catch (RuntimeException e) {
                asked = false;
                p.edit().putString("failed", String.valueOf(e.getMessage())).apply();
            }
        }
        String endpoint = p.getString("endpoint", null);
        if (endpoint != null) {
            out.put("state", "on");
            out.put("endpoint", endpoint);
            out.put("p256dh", p.getString("p256dh", ""));
            out.put("auth", p.getString("auth", ""));
        } else if (p.contains("failed")) {
            asked = false;
            out.put("state", "off");
            out.put("why", p.getString("failed", ""));
        } else {
            out.put("state", "waiting");
        }
        call.resolve(out);
    }

    @PluginMethod
    public void ask(PluginCall call) {
        if (granted() || Build.VERSION.SDK_INT < 33) {
            answer(call);
            return;
        }
        requestPermissionForAlias("show", call, "answer");
    }

    /** Android's own page for Life's notifications, for when its question can't be asked again. */
    @PluginMethod
    public void settings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        getActivity().startActivity(i);
        call.resolve();
    }

    @PermissionCallback
    private void answer(PluginCall call) {
        JSObject out = new JSObject();
        out.put("granted", granted());
        call.resolve(out);
    }

    /** The site's own view of the partner's latest post, so the widget is right without a push too. */
    @PluginMethod
    public void widget(PluginCall call) {
        Context context = getContext();
        boolean paired = Boolean.TRUE.equals(call.getBoolean("paired", false));
        String role = call.getString("role", "bride");
        UsStore.prefs(context).edit().putBoolean("paired", paired).putBoolean("night", Boolean.TRUE.equals(call.getBoolean("night", false)))
            .putString("role", "groom".equals(role) ? "groom" : "bride").apply();
        SharedPreferences.Editor days = context.getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE).edit().putString("lang", "ar".equals(call.getString("lang")) ? "ar" : "en");
        String wedding = call.getString("wedding");
        if (wedding != null && wedding.matches("\\d{4}-\\d{2}-\\d{2}")) days.putString("wedding", wedding);
        days.apply();
        String kind = call.getString("kind");
        if (!paired || kind == null) {
            UsStore.clear(context, paired);
        } else if (kind.matches("text|photo|sticker")) {
            byte[] photo = null;
            String data = call.getString("photo");
            if (data != null) {
                try {
                    photo = Base64.decode(data, Base64.DEFAULT);
                } catch (IllegalArgumentException ignored) {
                    // Drawn without it.
                }
            }
            // The site knows the whole chat, so what it says is the latest wins over what a push left here.
            UsStore.prefs(context).edit().remove("at").apply();
            UsStore.put(context, kind, call.getString("text"), call.getString("face"), call.getString("at", ""), photo);
        }
        CountdownWidget.refreshAll(context);
        call.resolve();
    }
}
