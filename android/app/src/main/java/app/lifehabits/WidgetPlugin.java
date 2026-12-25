package app.lifehabits;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import org.json.JSONArray;
import org.json.JSONException;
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
        if (!q.matches("water|weight|breathe|mood|checkin")) return;
        pending = q;
        if (live != null) live.notifyListeners("quick", new JSObject());
    }

    /** A quick log was queued while the app runs: tell the site to take it now. */
    static void pokeLive() {
        if (live != null) live.notifyListeners("quick", new JSObject());
    }

    /** Logs made from the widget or a reminder button, as a JSON list, and the queue emptied. */
    @PluginMethod
    public void takeQueued(PluginCall call) {
        JSObject out = new JSObject();
        out.put("logs", QuickStore.take(getContext()));
        call.resolve(out);
    }

    /** The reminders for the next days, kept by the phone so they come with Life closed. */
    @PluginMethod
    public void schedule(PluginCall call) {
        JSArray items = call.getArray("items");
        if (items == null) {
            call.reject("No items");
            return;
        }
        JSArray open = call.getArray("open", null);
        try {
            LifeReminders.replace(getContext(), new JSONArray(items.toString()), open == null ? null : new JSONArray(open.toString()));
            call.resolve();
        } catch (JSONException e) {
            call.reject("Bad items", e);
        }
    }

    /** Whether the phone lets Life show notifications: granted, denied or prompt. */
    @PluginMethod
    public void notifyState(PluginCall call) {
        JSObject out = new JSObject();
        out.put("state", notifyAllowed() ? "granted" : (Build.VERSION.SDK_INT >= 33 && getActivity() != null && !getActivity().shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS) && askedBefore() ? "denied" : "prompt"));
        call.resolve(out);
    }

    /** Asks once for permission to show reminders (Android 13 and newer). */
    @PluginMethod
    public void askNotify(PluginCall call) {
        if (!notifyAllowed() && Build.VERSION.SDK_INT >= 33 && getActivity() != null) {
            getContext().getSharedPreferences(LifeReminders.PREFS, Context.MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            ActivityCompat.requestPermissions(getActivity(), new String[] { Manifest.permission.POST_NOTIFICATIONS }, 4711);
        }
        JSObject out = new JSObject();
        out.put("state", notifyAllowed() ? "granted" : "prompt");
        call.resolve(out);
    }

    private boolean notifyAllowed() {
        if (Build.VERSION.SDK_INT < 33) return true;
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean askedBefore() {
        return getContext().getSharedPreferences(LifeReminders.PREFS, Context.MODE_PRIVATE).getBoolean("asked", false);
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
        else e.remove("falcon");
        Integer done = call.getInt("done");
        Integer total = call.getInt("total");
        if (done != null && total != null && done >= 0 && total >= 0) {
            e.putInt("done", Math.min(done, total));
            e.putInt("total", total);
        }
        Integer water = call.getInt("water");
        Integer waterGoal = call.getInt("waterGoal");
        if (water != null && waterGoal != null && water >= 0 && waterGoal >= 0 && waterGoal <= 40) {
            e.putString("waterDay", QuickStore.today());
            e.putInt("water", Math.min(water, 99));
            e.putInt("waterGoal", waterGoal);
        }
        e.apply();
        CountdownWidget.refreshAll(getContext());
        QuickWidget.refreshAll(getContext());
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

    private static final long BOOK_MAX = 25L * 1024 * 1024;

    /**
     * A file made on the phone, like the wedding book, handed over in pieces: `first` starts it, each
     * call adds its piece, and `last` opens Android's share sheet, or with `save` keeps it in Downloads.
     */
    @PluginMethod
    public void shareFile(PluginCall call) {
        String name = call.getString("name", "");
        String data = call.getString("data", "");
        if (!"application/pdf".equals(call.getString("mime")) || name == null || !name.matches("[A-Za-z0-9][A-Za-z0-9-]*(\\.[A-Za-z0-9-]+)*\\.pdf") || name.length() > 80) {
            call.reject("bad_file");
            return;
        }
        boolean save = Boolean.TRUE.equals(call.getBoolean("save", false));
        if (save && Build.VERSION.SDK_INT < 29) {
            call.reject("cant_save");
            return;
        }
        try {
            File dir = new File(getContext().getCacheDir(), "share");
            if (!dir.exists() && !dir.mkdirs()) throw new Exception("No cache folder");
            File file = new File(dir, name);
            boolean first = Boolean.TRUE.equals(call.getBoolean("first", false));
            if (first) {
                // The last one was shared long ago; two books don't need to sit here.
                File[] old = dir.listFiles((d, n) -> n.endsWith(".pdf"));
                if (old != null) for (File f : old) if (!f.delete()) f.deleteOnExit();
            } else if (!file.exists()) {
                call.reject("not_started");
                return;
            }
            byte[] bytes = Base64.decode(data == null ? "" : data, Base64.DEFAULT);
            if (file.length() + bytes.length > BOOK_MAX) {
                if (!file.delete()) file.deleteOnExit();
                call.reject("too_big");
                return;
            }
            try (FileOutputStream out = new FileOutputStream(file, true)) {
                out.write(bytes);
            }
            JSObject done = new JSObject();
            if (!Boolean.TRUE.equals(call.getBoolean("last", false))) {
                done.put("size", file.length());
                call.resolve(done);
                return;
            }
            if (save) {
                keep(file, name);
                done.put("saved", true);
                call.resolve(done);
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType("application/pdf").putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(android.content.ClipData.newRawUri(name, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent chooser = Intent.createChooser(send, null);
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            done.put("shared", true);
            call.resolve(done);
        } catch (Exception e) {
            call.reject("Could not share", e);
        }
    }

    @androidx.annotation.RequiresApi(29)
    private void keep(File file, String name) throws Exception {
        android.content.ContentResolver files = getContext().getContentResolver();
        android.content.ContentValues v = new android.content.ContentValues();
        v.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, name);
        v.put(android.provider.MediaStore.Downloads.MIME_TYPE, "application/pdf");
        v.put(android.provider.MediaStore.Downloads.IS_PENDING, 1);
        Uri to = files.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (to == null) throw new Exception("No Downloads folder");
        try (java.io.OutputStream out = files.openOutputStream(to)) {
            if (out == null) throw new Exception("Can't write");
            java.nio.file.Files.copy(file.toPath(), out);
        } catch (Exception e) {
            files.delete(to, null, null);
            throw e;
        }
        v.clear();
        v.put(android.provider.MediaStore.Downloads.IS_PENDING, 0);
        files.update(to, v, null, null);
    }
}
