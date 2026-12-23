package app.lifehabits;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.text.Layout;
import android.text.StaticLayout;
import android.text.TextDirectionHeuristics;
import android.text.TextPaint;
import android.text.TextUtils;
import androidx.core.content.res.ResourcesCompat;

/**
 * Draws the home screen widget as one picture, in the look of the app: the partner's latest photo,
 * words or sticker, with the days to the wedding in the corner. Before there's a post, the two of
 * them stand under the arch with the number above.
 */
final class UsPicture {

    /** What the widget shows. `days` null means no date is set yet. */
    static final class Scene {
        Integer days;
        String daysLabel = "";
        String kind; // null, text, photo, sticker
        String text = "";
        String face = "happy";
        Bitmap photo;
        boolean partnerBride = true;
        boolean night;
        boolean rtl;
        boolean camera;
    }

    private static final int WHITE = 0xFFFFFFFF;
    private final Context context;
    private final Canvas c;
    private final Scene s;
    private final float w;
    private final float h;
    /** One dp. */
    private final float u;

    private UsPicture(Context context, Canvas c, Scene s, float w, float h, float u) {
        this.context = context;
        this.c = c;
        this.s = s;
        this.w = w;
        this.h = h;
        this.u = u;
    }

    static Bitmap draw(Context context, Scene s, int widthDp, int heightDp, float density) {
        // Launchers refuse very large pictures; two pixels per dp is already sharp at this size.
        float u = Math.min(density, 2.5f);
        int w = Math.max(1, Math.round(widthDp * u));
        int h = Math.max(1, Math.round(heightDp * u));
        Bitmap out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(out);
        Path edge = new Path();
        edge.addRoundRect(new RectF(0, 0, w, h), 26 * u, 26 * u, Path.Direction.CW);
        c.save();
        c.clipPath(edge);
        new UsPicture(context, c, s, w, h, u).paint();
        c.restore();
        return out;
    }

    private int sky() { return s.night ? 0xFF25316A : 0xFFD8ECFB; }
    private int ink() { return s.night ? WHITE : Bean.INK; }

    private Typeface font(boolean heavy) {
        try {
            Typeface t = ResourcesCompat.getFont(context, heavy ? R.font.baloo_800 : R.font.baloo_600);
            if (t != null) return t;
        } catch (RuntimeException ignored) {
            // The phone's own bold face will do.
        }
        return Typeface.DEFAULT_BOLD;
    }

    /** x measured from where reading starts. */
    private float x(float fromStart) { return s.rtl ? w - fromStart : fromStart; }

    private void paint() {
        if ("photo".equals(s.kind) && s.photo != null) {
            photo();
        } else {
            c.drawColor(sky());
            hills();
            if ("sticker".equals(s.kind)) sticker();
            else if ("text".equals(s.kind) && !s.text.trim().isEmpty()) words();
            else {
                together();
                if (s.camera) camera();
                return; // the number is already the main thing here
            }
        }
        if (s.days != null) chip();
        if (s.camera) camera();
    }

    private void hills() {
        float top = h * 0.64f;
        Path back = new Path();
        back.moveTo(0, top + h * 0.1f);
        back.quadTo(w * 0.28f, top - h * 0.13f, w * 0.56f, top + h * 0.03f);
        back.quadTo(w * 0.8f, top + h * 0.15f, w, top - h * 0.05f);
        back.lineTo(w, h);
        back.lineTo(0, h);
        back.close();
        c.drawPath(back, Bean.paint(s.night ? 0xFF316E5B : 0xFFBFE3C3));
        Path front = new Path();
        front.moveTo(0, h * 0.86f);
        front.quadTo(w * 0.32f, h * 0.72f, w * 0.58f, h * 0.81f);
        front.quadTo(w * 0.8f, h * 0.88f, w, h * 0.77f);
        front.lineTo(w, h);
        front.lineTo(0, h);
        front.close();
        c.drawPath(front, Bean.paint(s.night ? 0xFF3F8A6C : 0xFF8FD0A0));
    }

    /** Whether there's more room across than down by enough to put things side by side. */
    private boolean wide() { return w > h * 1.45f; }
    private boolean small() { return w < 220 * u; }

    private void together() {
        // They stand clear of the camera button: beside it on a wide widget, before it on a small square one.
        float from = wide() ? w * 0.43f : 8 * u;
        float to = w - (s.camera && (wide() || small()) ? 58 : 8) * u;
        float size = Math.min(h * (wide() ? 0.74f : 0.46f) / 150f, (to - from) / 200f);
        float mid = x((from + to) / 2);
        float ground = h - Math.max(6 * u, h * 0.05f);
        float gap = 50 * size;
        Bean.draw(c, s.partnerBride, s.night ? "calm" : "happy", mid - (s.rtl ? -gap : gap), ground, size, s.rtl, 3);
        Bean.draw(c, !s.partnerBride, "happy", mid + (s.rtl ? -gap : gap), ground, size, !s.rtl, 3);

        float room = wide() ? w * 0.38f : w - 28 * u;
        float cx = wide() ? x(w * 0.22f) : w / 2;
        if (s.days == null) {
            text(s.daysLabel, cx, h * (wide() ? 0.5f : 0.25f), room, h * 0.4f, 20 * u, true, ink(), 3);
            return;
        }
        float big = Math.min(wide() ? h * 0.52f : h * 0.32f, room * 0.62f);
        TextPaint p = type(true, big, ink());
        p.setTextAlign(Paint.Align.CENTER);
        String n = String.valueOf(s.days);
        while (p.measureText(n) > room && p.getTextSize() > 12 * u) p.setTextSize(p.getTextSize() * 0.94f);
        float base = wide() ? h * 0.55f : h * 0.3f;
        c.drawText(n, cx, base, p);
        TextPaint q = type(true, Math.min(18 * u, big * 0.34f), ink());
        q.setTextAlign(Paint.Align.CENTER);
        while (q.measureText(s.daysLabel) > room && q.getTextSize() > 9 * u) q.setTextSize(q.getTextSize() * 0.94f);
        c.drawText(s.daysLabel, cx, base + q.getTextSize() * 1.25f, q);
    }

    private void words() {
        float size = Math.min(h * (small() ? 0.4f : 0.62f), w * (wide() ? 0.22f : 0.3f) * 1.55f) / 150f;
        float bean = 100 * size;
        float ground = h - Math.max(5 * u, h * 0.045f);
        float left = 12 * u + bean * 0.5f;
        Bean.draw(c, s.partnerBride, "happy", x(left), ground, size, s.rtl, 3);

        // The bubble fills what's left: beside the head when there's width, above it when there isn't.
        // A low widget keeps the days in the camera's column, a small one beside the feet, so the words get the room.
        float top = (s.days != null && !tight() ? 44 : 10) * u;
        float start;
        float bottom;
        if (wide()) {
            start = 12 * u + bean + 10 * u;
            bottom = h - 14 * u;
        } else {
            start = 12 * u;
            bottom = ground - 150 * size - 4 * u;
        }
        float end = 12 * u + (wide() && (s.camera || (tight() && s.days != null)) ? 50 * u : 0);
        RectF box = s.rtl ? new RectF(end, top, w - start, bottom) : new RectF(start, top, w - end, bottom);
        if (box.height() < 30 * u) box.top = Math.max(8 * u, box.bottom - 30 * u);
        int paper = s.night ? 0xFF141B36 : WHITE;
        StaticLayout t = fit(s.text.trim(), box.width() - 26 * u, box.height() - 18 * u, Math.min(24 * u, h * 0.2f), true, ink(), 5);
        // Hug the words instead of leaving a big empty bubble.
        float need = t.getHeight() + 18 * u;
        if (need < box.height()) {
            if (wide()) box.top = Math.max(box.top, box.bottom - Math.max(need, 40 * u) - (box.height() - need) * 0.35f);
            else box.top = box.bottom - need;
            box.bottom = box.top + need;
        }
        c.drawRoundRect(box, 20 * u, 20 * u, Bean.paint(paper));
        Path tail = new Path();
        if (wide()) {
            float ty = Math.min(box.bottom - 16 * u, ground - 80 * size);
            ty = Math.max(ty, box.top + 16 * u);
            float bx = s.rtl ? box.right : box.left;
            float d = s.rtl ? 9 * u : -9 * u;
            tail.moveTo(bx, ty - 9 * u);
            tail.quadTo(bx + d * 0.4f, ty, bx + d, ty + 6 * u);
            tail.quadTo(bx + d * 0.2f, ty + 9 * u, bx, ty + 7 * u);
        } else {
            float tx = x(left);
            tail.moveTo(tx - 9 * u, box.bottom);
            tail.quadTo(tx, box.bottom + 3 * u, tx, box.bottom + 9 * u);
            tail.quadTo(tx + 8 * u, box.bottom + 5 * u, tx + 10 * u, box.bottom);
        }
        tail.close();
        c.drawPath(tail, Bean.paint(paper));
        c.save();
        c.translate(box.left + 13 * u, box.top + (box.height() - t.getHeight()) / 2);
        t.draw(c);
        c.restore();
    }

    private boolean tight() { return small() || (wide() && h < 190 * u); }

    private void sticker() {
        float size = Math.min(h * (small() ? 0.76f : 0.82f), w * (small() ? 0.62f : 0.72f) * 1.5f) / 156f;
        Bean.draw(c, s.partnerBride, s.face, small() && s.camera ? x(w * 0.41f) : w / 2, h - Math.max(6 * u, h * 0.05f), size, false, 0);
    }

    private void photo() {
        Bitmap b = s.photo;
        float k = Math.max(w / b.getWidth(), h / b.getHeight());
        c.save();
        c.translate((w - b.getWidth() * k) / 2, (h - b.getHeight() * k) / 2);
        c.scale(k, k);
        c.drawBitmap(b, 0, 0, new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG));
        c.restore();
        // The sender looks in from the bottom edge.
        float size = Math.min(h * 0.62f, 110 * u) / 150f;
        Bean.draw(c, s.partnerBride, "happy", x(14 * u + 48 * size), h + 52 * size, size, s.rtl, 3);
        float line = w - 14 * u - 100 * size - (s.camera ? 66 : 14) * u - 24 * u;
        if (!s.text.trim().isEmpty() && h > 110 * u && line > 60 * u) {
            StaticLayout t = fit(s.text.trim(), line, 40 * u, 15 * u, false, Bean.INK, 2);
            float tw = 0;
            for (int i = 0; i < t.getLineCount(); i++) tw = Math.max(tw, t.getLineWidth(i));
            tw = Math.min(tw + 24 * u, t.getWidth() + 24 * u);
            float start = 14 * u + 100 * size + 6 * u;
            float th = t.getHeight() + 12 * u;
            RectF box = s.rtl ? new RectF(w - start - tw, h - 14 * u - th, w - start, h - 14 * u) : new RectF(start, h - 14 * u - th, start + tw, h - 14 * u);
            c.drawRoundRect(box, 16 * u, 16 * u, Bean.paint(WHITE));
            c.save();
            boolean rtlText = t.getParagraphDirection(0) == Layout.DIR_RIGHT_TO_LEFT;
            c.translate(rtlText ? box.right - 12 * u - t.getWidth() : box.left + 12 * u, box.top + 6 * u);
            t.draw(c);
            c.restore();
        }
    }

    /** The days to the wedding, small, in the corner where nothing else sits. */
    private void chip() {
        if (h < 84 * u) return;
        TextPaint p = type(true, 15 * u, "photo".equals(s.kind) ? Bean.INK : ink());
        String label = TextUtils.isEmpty(s.daysLabel) ? "" : s.daysLabel;
        String t = s.days + " " + label;
        boolean words = "text".equals(s.kind);
        if (small() || (words && tight()) || (!"photo".equals(s.kind) && h < 150 * u)) t = String.valueOf(s.days);
        float tw = Math.max(p.measureText(t) + 22 * u, 42 * u);
        float inset = 10 * u;
        float top = 10 * u;
        if (words && small()) {
            inset = (s.camera ? 58 : 10) * u;
            top = h - 10 * u - 35 * u;
        }
        RectF box = s.rtl ? new RectF(inset, top, inset + tw, top + 28 * u) : new RectF(w - inset - tw, top, w - inset, top + 28 * u);
        c.drawRoundRect(box, 14 * u, 14 * u, Bean.paint("photo".equals(s.kind) ? WHITE : s.night ? 0xFF3D4B90 : WHITE));
        StaticLayout one = StaticLayout.Builder.obtain(t, 0, t.length(), p, (int) Math.ceil(tw)).setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setTextDirection(s.rtl ? TextDirectionHeuristics.RTL : TextDirectionHeuristics.LTR).setIncludePad(false).setMaxLines(1).build();
        c.save();
        c.translate(box.left, box.centerY() - one.getHeight() / 2f + 0.5f * u);
        one.draw(c);
        c.restore();
    }

    /** Send one back: the same yellow camera button as in the app. */
    private void camera() {
        float r = 21 * u;
        float cx = x(w - 10 * u - r);
        float cy = h - 10 * u - r;
        c.drawCircle(cx, cy, r, Bean.paint(Bean.SUN));
        c.save();
        c.translate(cx, cy);
        c.scale(u * 0.95f, u * 0.95f);
        Bean.line(c, "M-9-5h3l2-3h8l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-18a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2Z", Bean.INK, 2.2f);
        Bean.line(c, "M0-2.4a3.8 3.8 0 1 0 .01 0Z", Bean.INK, 2.2f);
        c.restore();
    }

    private TextPaint type(boolean heavy, float size, int color) {
        TextPaint p = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
        p.setTypeface(font(heavy));
        p.setTextSize(size);
        p.setColor(color);
        return p;
    }

    /** The largest size at which the words fit; at the smallest, they end in an ellipsis. */
    private StaticLayout fit(String t, float width, float height, float size, boolean heavy, int color, int lines) {
        int room = Math.max(1, (int) width);
        for (float at = size; ; at *= 0.92f) {
            boolean least = at < 12.5f * u;
            StaticLayout l = StaticLayout.Builder.obtain(t, 0, t.length(), type(heavy, at, color), room)
                .setTextDirection(TextDirectionHeuristics.FIRSTSTRONG_LTR).setIncludePad(false).setLineSpacing(0, 0.8f)
                .setEllipsize(TextUtils.TruncateAt.END).setMaxLines(least ? Math.max(1, Math.min(lines, (int) (height / (at * 1.3f)))) : lines).build();
            boolean cut = l.getLineCount() > 0 && l.getEllipsisCount(l.getLineCount() - 1) > 0;
            if (least || (!cut && l.getHeight() <= height)) return l;
        }
    }

    private void text(String t, float cx, float cy, float width, float height, float size, boolean heavy, int color, int lines) {
        StaticLayout l = fit(t, width, height, size, heavy, color, lines);
        StaticLayout mid = StaticLayout.Builder.obtain(t, 0, t.length(), l.getPaint(), (int) width).setAlignment(Layout.Alignment.ALIGN_CENTER)
            .setTextDirection(TextDirectionHeuristics.FIRSTSTRONG_LTR).setIncludePad(false).setMaxLines(lines).build();
        c.save();
        c.translate(cx - width / 2, cy - mid.getHeight() / 2f);
        mid.draw(c);
        c.restore();
    }
}
