package app.lifehabits;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the site hand the home screen widget its numbers. Only what the widget shows is kept. */
@CapacitorPlugin(name = "LifeWidget")
public class WidgetPlugin extends Plugin {

    /** Which launcher shortcut opened the app (water, weight, breathe), until the site takes it. */
    private static String pending = null;
    private static WidgetPlugin live = null;
    private static final String QUICK = "app.lifehabits.QUICK_";

    @Override
    public void load() {
        live = this;
    }

    /** Called by the activity for its launch intent and every new one. */
    static void offerLaunch(Intent intent) {
        if (intent == null || intent.getAction() == null || !intent.getAction().startsWith(QUICK)) return;
        String q = intent.getAction().substring(QUICK.length()).toLowerCase(java.util.Locale.ROOT);
        if (!q.matches("water|weight|breathe")) return;
        pending = q;
        if (live != null) live.notifyListeners("quick", new JSObject());
    }

    @PluginMethod
    public void takeLaunch(PluginCall call) {
        JSObject out = new JSObject();
        if (pending != null) out.put("q", pending);
        pending = null;
        call.resolve(out);
    }

    @PluginMethod
    public void update(PluginCall call) {
        SharedPreferences.Editor e = getContext().getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE).edit();
        String wedding = call.getString("wedding");
        if (wedding != null && wedding.matches("\\d{4}-\\d{2}-\\d{2}")) e.putString("wedding", wedding);
        String lang = call.getString("lang");
        if (lang != null) e.putString("lang", "ar".equals(lang) ? "ar" : "en");
        String falcon = call.getString("falcon");
        if (falcon != null && !falcon.trim().isEmpty()) e.putString("falcon", falcon.trim().length() > 20 ? falcon.trim().substring(0, 20) : falcon.trim());
        Integer done = call.getInt("done");
        Integer total = call.getInt("total");
        if (done != null && total != null && done >= 0 && total >= 0) {
            e.putInt("done", Math.min(done, total));
            e.putInt("total", total);
        }
        e.apply();
        CountdownWidget.refreshAll(getContext());
        call.resolve();
    }

    /** Opens the phone's share sheet with a picture the site drew (the countdown card). */
    @PluginMethod
    public void shareImage(PluginCall call) {
        String data = call.getString("base64");
        if (data == null || data.isEmpty()) {
            call.reject("No picture");
            return;
        }
        try {
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder");
            File file = new File(dir, "countdown.png");
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(bytes);
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("image/png");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, null);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not share", e);
        }
    }
}
