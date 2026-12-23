package app.lifehabits;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** The partner's latest post, kept on the phone so the widget can show it with Life closed. */
final class UsStore {

    static final String PREFS = "life_us";
    private static final String PHOTO = "us-latest.jpg";
    private static final int SIDE = 1000;

    private UsStore() {}

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** Keeps a post if it's newer than the one already here. `photo` is only read for photos. */
    static synchronized void put(Context context, String kind, String text, String face, String at, byte[] photo) {
        SharedPreferences p = prefs(context);
        if (at == null || at.compareTo(p.getString("at", "")) < 0) return;
        SharedPreferences.Editor e = p.edit().putString("kind", kind).putString("text", text == null ? "" : text).putString("face", face == null ? "happy" : face).putString("at", at);
        if (photo != null && savePhoto(context, photo)) e.putString("photoAt", at);
        e.apply();
    }

    /** Nothing to show: the two are no longer paired, or the post was taken back. */
    static synchronized void clear(Context context, boolean paired) {
        prefs(context).edit().remove("kind").remove("text").remove("face").remove("at").remove("photoAt").putBoolean("paired", paired).apply();
        File f = new File(context.getFilesDir(), PHOTO);
        if (f.exists() && !f.delete()) f.deleteOnExit();
    }

    private static boolean savePhoto(Context context, byte[] bytes) {
        Bitmap b = shrink(bytes);
        if (b == null) return false;
        File next = new File(context.getFilesDir(), PHOTO + ".new");
        try (FileOutputStream out = new FileOutputStream(next)) {
            if (!b.compress(Bitmap.CompressFormat.JPEG, 88, out)) return false;
        } catch (Exception ex) {
            return false;
        }
        return next.renameTo(new File(context.getFilesDir(), PHOTO));
    }

    static Bitmap shrink(byte[] bytes) {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
        if (o.outWidth <= 0 || o.outHeight <= 0) return null;
        int by = 1;
        while (Math.max(o.outWidth, o.outHeight) / (by * 2) >= SIDE) by *= 2;
        o.inJustDecodeBounds = false;
        o.inSampleSize = by;
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
    }

    static Bitmap photo(Context context) {
        SharedPreferences p = prefs(context);
        if (!p.getString("photoAt", "-").equals(p.getString("at", ""))) return null;
        return BitmapFactory.decodeFile(new File(context.getFilesDir(), PHOTO).getPath());
    }

    /** Reads a picture the push points at. Only https, only a few megabytes, only a few seconds. */
    static byte[] fetch(String url) {
        if (url == null || !url.startsWith("https://")) return null;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(5000);
            c.setReadTimeout(7000);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream()) {
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    if (out.size() > 8_000_000) return null;
                }
                return out.toByteArray();
            }
        } catch (Exception e) {
            return null;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
