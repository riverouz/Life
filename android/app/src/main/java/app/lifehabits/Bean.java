package app.lifehabits;

import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import androidx.core.graphics.PathParser;
import java.util.HashMap;
import java.util.Map;

/**
 * The two characters, drawn with the same lines as on the site (src/components/us/Bean.tsx):
 * she is the yellow one with a sprout, he is the blue one with the curls. (0,0) is the ground
 * under the feet; one is about 96 wide and 150 tall.
 */
final class Bean {

    static final int INK = 0xFF1B2445;
    static final int SUN = 0xFFFFC531;
    static final int SUN_DEEP = 0xFFF0A500;
    static final int BLUE = 0xFF3F7BF6;
    static final int BLUE_DEEP = 0xFF2456C9;
    private static final String HEART = "M0 6C-7 1-10-2-10-6A5 5 0 0 1 0-8 5 5 0 0 1 10-6C10-2 7 1 0 6Z";
    private static final Map<String, Path> PATHS = new HashMap<>();

    private Bean() {}

    static synchronized Path path(String d) {
        Path p = PATHS.get(d);
        if (p == null) {
            p = PathParser.createPathFromPathData(d);
            PATHS.put(d, p);
        }
        return p;
    }

    static void fill(Canvas c, String d, int color) {
        c.drawPath(path(d), paint(color));
    }

    static void line(Canvas c, String d, int color, float width) {
        Paint p = paint(color);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width);
        p.setStrokeCap(Paint.Cap.ROUND);
        p.setStrokeJoin(Paint.Join.ROUND);
        c.drawPath(path(d), p);
    }

    static Paint paint(int color) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(color);
        return p;
    }

    /** One of them, standing at (x, y), `scale` times the drawing's own size. */
    static void draw(Canvas c, boolean bride, String face, float x, float y, float scale, boolean flip, float look) {
        int body = bride ? SUN : BLUE;
        int shade = bride ? SUN_DEEP : BLUE_DEEP;
        c.save();
        c.translate(x, y);
        c.scale(flip ? -scale : scale, scale);

        line(c, "M-18-14V-3h-9M18-14V-3h9", INK, 7);
        fill(c, "M-46-54C-48-104-30-130 0-130S48-104 46-54C45-22 30-10 0-10S-45-22-46-54Z", body);
        fill(c, "M-46-54C-45-22-30-10 0-10S45-22 46-54C38-30 24-24 0-24S-38-30-46-54Z", shade);
        if (bride) {
            fill(c, "M-4-128q-16-20-2-26 12 2 6 26Z", shade);
            fill(c, "M0-128q14-18 24-8-2 12-24 8Z", shade);
        } else {
            fill(c, "M-22-124q6-16 16-6 6-16 14-3 12-9 14 8-20-9-44 1Z", shade);
        }
        Paint cheek = paint(0xBFFF8A6B);
        c.drawCircle(-31, -72, 6, cheek);
        c.drawCircle(33, -72, 6, cheek);
        face(c, face == null ? "calm" : face, look, shade);
        c.restore();
    }

    private static void face(Canvas c, String face, float look, int shade) {
        String left = "open";
        String right = "open";
        String mouth = "smile";
        switch (face) {
            case "happy": left = right = "arc"; break;
            case "laugh": left = right = "arc"; mouth = "laugh"; break;
            case "love": left = right = "heart"; mouth = "laugh"; break;
            case "kiss": left = right = "shut"; mouth = "kiss"; break;
            case "wink": right = "shut"; break;
            case "shock": left = right = "wide"; mouth = "o"; break;
            case "look": mouth = "o"; break;
            case "cry": left = right = "shut"; mouth = "sad"; break;
            case "sad": mouth = "sad"; break;
            case "grumpy": mouth = "flat"; break;
            case "sleep": left = right = "shut"; mouth = "tiny"; break;
            case "cool": left = right = "shades"; break;
            case "strong": left = right = "arc"; mouth = "grit"; break;
            case "grit": left = right = "tight"; mouth = "grit"; break;
            default: break;
        }
        if ("shades".equals(left)) {
            fill(c, "M-30-97h60v5h-3q-1 14-12 14t-13-14h-4q-2 14-13 14t-12-14h-3Z", INK);
        } else {
            eye(c, -15, left, look);
            eye(c, 17, right, look);
        }
        if ("sad".equals(face)) line(c, "M-24-103l14-5M26-103l-14-5", INK, 4);
        if ("grumpy".equals(face)) line(c, "M-25-107l15 6M27-107l-15 6", INK, 4);

        switch (mouth) {
            case "laugh":
                fill(c, "M-13-74h26q-2 17-13 17t-13-17Z", INK);
                fill(c, "M-6-60q6-6 12 0-6 5-12 0Z", 0xFFFF6B6B);
                break;
            case "grit":
                c.drawRoundRect(-13, -76, 13, -65, 5, 5, paint(0xFFFFFFFF));
                line(c, "M-8-76H8a5 5 0 0 1 5 5v1a5 5 0 0 1-5 5H-8a5 5 0 0 1-5-5v-1a5 5 0 0 1 5-5Z", INK, 3.5f);
                line(c, "M-4-76v11M5-76v11", INK, 2.5f);
                break;
            case "o": c.drawOval(-6, -74, 6, -58, paint(INK)); break;
            case "sad": line(c, "M-8-63q8-9 16 0", INK, 4); break;
            case "flat": line(c, "M-8-66h16", INK, 4); break;
            case "tiny": line(c, "M-4-67q4 4 8 0", INK, 4); break;
            case "kiss":
                c.save();
                c.translate(2, -65);
                c.scale(0.75f, 0.75f);
                fill(c, HEART, 0xFFFF5D4D);
                c.restore();
                break;
            default: line(c, "M-8-70q8 8 16 0", INK, 4); break;
        }
        if ("cry".equals(face)) {
            fill(c, "M-27-82q-7 13 0 17 8-4 0-17ZM30-82q-7 13 0 17 8-4 0-17Z", 0xFF7CC3F7);
            line(c, "M-27-82q-7 13 0 17 8-4 0-17ZM30-82q-7 13 0 17 8-4 0-17Z", INK, 1.5f);
        }
        if ("sleep".equals(face)) line(c, "M30-128h13l-13 15h13M49-146h9l-9 11h9", INK, 3.5f);
        if ("strong".equals(face)) line(c, "M-42-56q-20-2-20-20 0-10 8-12M42-56q20-2 20-20 0-10-8-12", shade, 12);
    }

    private static void eye(Canvas c, float x, String kind, float look) {
        c.save();
        c.translate(x, 0);
        switch (kind) {
            case "arc": line(c, "M-8-85q8-11 16 0", INK, 4); break;
            case "shut": line(c, "M-8-90q8 9 16 0", INK, 4); break;
            case "tight": line(c, x < 0 ? "M-6-94l12 6-12 6" : "M6-94l-12 6 12 6", INK, 4); break;
            case "heart":
                c.translate(0, -86);
                fill(c, HEART, 0xFFFF5D4D);
                break;
            case "wide":
                c.drawCircle(0, -88, 11.5f, paint(0xFFFFFFFF));
                c.drawCircle(0, -88, 4, paint(INK));
                break;
            default:
                c.drawOval(-8.5f, -98.5f, 8.5f, -77.5f, paint(0xFFFFFFFF));
                c.drawCircle(look, -87, 5, paint(INK));
                break;
        }
        c.restore();
    }
}
