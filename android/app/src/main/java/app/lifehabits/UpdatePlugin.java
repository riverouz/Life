package app.lifehabits;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The in-app Update button: downloads the newest Life install from the live site and opens
 * Android's installer. Android always asks the person to confirm; nothing installs on its own.
 * Only addresses on the app's own site are accepted.
 */
@CapacitorPlugin(name = "LifeUpdate")
public class UpdatePlugin extends Plugin {
    private static final String SITE = "https://life-habits.vercel.app/";
    private volatile boolean busy = false;

    @PluginMethod
    public void info(PluginCall call) {
        JSObject r = new JSObject();
        r.put("version", installedVersion(getContext()));
        r.put("canInstall", canInstall(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", SITE + "life.apk");
        if (url == null || !url.startsWith(SITE) || url.contains("..")) {
            call.reject("bad_url");
            return;
        }
        if (busy) {
            call.reject("busy");
            return;
        }
        Context ctx = getContext();
        if (!canInstall(ctx)) {
            // Android needs a one-time OK for Life to open the installer.
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(s);
            JSObject r = new JSObject();
            r.put("state", "permission");
            call.resolve(r);
            return;
        }
        busy = true;
        new Thread(() -> {
            try {
                File dir = new File(ctx.getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("no_dir");
                File apk = new File(dir, "Life.apk");
                download(url, apk);
                PackageInfo pi = ctx.getPackageManager().getPackageArchiveInfo(apk.getAbsolutePath(), 0);
                if (pi == null || !ctx.getPackageName().equals(pi.packageName)) throw new Exception("bad_file");
                long got = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
                if (got <= installedVersion(ctx)) {
                    busy = false;
                    JSObject r = new JSObject();
                    r.put("state", "not_newer");
                    call.resolve(r);
                    return;
                }
                Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                busy = false;
                JSObject r = new JSObject();
                r.put("state", "installer");
                call.resolve(r);
            } catch (Exception e) {
                busy = false;
                call.reject(e.getMessage() != null ? e.getMessage() : "failed");
            }
        }).start();
    }

    private void download(String url, File to) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        try {
            if (c.getResponseCode() != 200) throw new Exception("http_" + c.getResponseCode());
            long total = c.getContentLengthLong();
            long done = 0;
            int lastPct = -1;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(to)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    done += n;
                    if (total > 0) {
                        int pct = (int) (done * 100 / total);
                        if (pct != lastPct) {
                            lastPct = pct;
                            JSObject p = new JSObject();
                            p.put("pct", pct);
                            notifyListeners("progress", p);
                        }
                    }
                }
            }
        } finally {
            c.disconnect();
        }
    }

    private static boolean canInstall(Context ctx) {
        return ctx.getPackageManager().canRequestPackageInstalls();
    }

    private static long installedVersion(Context ctx) {
        try {
            PackageInfo p = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return 0;
        }
    }
}
