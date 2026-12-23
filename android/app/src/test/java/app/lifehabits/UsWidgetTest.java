package app.lifehabits;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.time.LocalDate;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.annotation.Config;
import org.robolectric.annotation.GraphicsMode;

/** Draws the widget with Android's own graphics into build/widget-shots, and checks what a push leaves behind. */
@RunWith(RobolectricTestRunner.class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = 35, application = android.app.Application.class)
public class UsWidgetTest {

    private Context context;

    @Before
    public void start() {
        context = RuntimeEnvironment.getApplication();
        MainActivity.visible = false;
    }

    private static void save(Bitmap b, String name) throws Exception {
        File dir = new File("build/widget-shots");
        assertTrue(dir.exists() || dir.mkdirs());
        try (FileOutputStream out = new FileOutputStream(new File(dir, name + ".png"))) {
            assertTrue(b.compress(Bitmap.CompressFormat.PNG, 100, out));
        }
    }

    private static Bitmap plate() {
        Bitmap b = Bitmap.createBitmap(800, 600, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(0xFFB98A5E);
        c.drawCircle(400, 300, 250, Bean.paint(0xFFFFFFFF));
        c.drawCircle(400, 300, 190, Bean.paint(0xFFD8402F));
        c.drawCircle(330, 260, 60, Bean.paint(0xFF4FAE6A));
        c.drawCircle(470, 340, 70, Bean.paint(0xFFFFC531));
        return b;
    }

    @Test
    public void drawsEverySceneAtEverySize() throws Exception {
        int[][] sizes = { { 250, 130 }, { 340, 160 }, { 160, 170 }, { 320, 320 }, { 280, 70 } };
        String[] kinds = { "none", "text", "long", "photo", "sticker" };
        Bitmap sheet = Bitmap.createBitmap(2000, 2060, Bitmap.Config.ARGB_8888);
        Canvas all = new Canvas(sheet);
        all.drawColor(0xFF8A8F9C);
        float y = 10;
        for (int[] size : sizes) {
            float shrink = size[0] == 340 ? 0.44f : 0.46f;
            for (boolean ar : new boolean[] { false, true }) {
                float x = 10;
                for (String kind : kinds) {
                    android.graphics.RectF at = new android.graphics.RectF(x, y, x + size[0] * 2.5f * shrink, y + size[1] * 2.5f * shrink);
                    all.drawBitmap(one(kind, ar, size), null, at, new android.graphics.Paint(android.graphics.Paint.FILTER_BITMAP_FLAG));
                    x = at.right + 10;
                }
                y += size[1] * 2.5f * shrink + 10;
            }
        }
        save(sheet, "sheet");
    }

    private Bitmap one(String kind, boolean ar, int[] size) {
        UsPicture.Scene s = new UsPicture.Scene();
        s.days = 94;
        s.daysLabel = ar ? "يومًا على الزفاف" : "days to go";
        s.rtl = ar;
        s.night = ar && !"photo".equals(kind);
        s.partnerBride = !ar;
        s.camera = true;
        s.face = "love";
        if ("text".equals(kind)) s.text = ar ? "دورك في الطبخ يوم الجمعة" : "Save me the one with sesame";
        if ("long".equals(kind)) s.text = ar ? "وصلت إلى البيت قبل قليل، والقطة نائمة على كرسيك منذ الصباح ولا تريد أن تتحرك من مكانها أبدًا" : "I just got home and the cat has been asleep on your chair since this morning and will not move for anyone at all";
        if ("photo".equals(kind)) {
            s.photo = plate();
            s.text = ar ? "غداء اليوم" : "Lunch today";
        }
        s.kind = "none".equals(kind) ? null : "long".equals(kind) ? "text" : kind;
        Bitmap b = UsPicture.draw(context, s, size[0], size[1], 2.5f);
        assertEquals(Math.round(size[0] * 2.5f), b.getWidth());
        return b;
    }

    @Test
    public void aPushReachesTheWidgetAndTheShade() throws Exception {
        UsPushService.take(context, new JSONObject().put("kind", "text").put("title", "Sara").put("body", "Too late").put("text", "Too late").put("role", "bride").put("at", "2026-12-23T10:00:00+00:00").put("tag", "duo-chat").put("url", "/?go=chat"));
        UsPicture.Scene s = CountdownWidget.scene(context, LocalDate.parse("2026-12-23"));
        assertEquals("text", s.kind);
        assertEquals("Too late", s.text);
        assertTrue(s.partnerBride);
        NotificationManager nm = context.getSystemService(NotificationManager.class);
        assertEquals(1, nm.getActiveNotifications().length);
        Notification n = nm.getActiveNotifications()[0].getNotification();
        assertEquals("Too late", String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT)));
        assertEquals(UsPushService.CHANNEL, n.getChannelId());

        // An older post that arrives late doesn't take the widget back.
        UsPushService.take(context, new JSONObject().put("kind", "sticker").put("title", "Sara").put("body", "Sent a sticker").put("face", "love").put("role", "bride").put("at", "2026-12-23T09:00:00+00:00").put("tag", "duo-chat"));
        assertEquals("Too late", CountdownWidget.scene(context, LocalDate.parse("2026-12-23")).text);

        UsPushService.clear(context);
        assertEquals(0, nm.getActiveNotifications().length);
    }

    @Test
    public void aPushStaysQuietWhileLifeIsOpen() throws Exception {
        MainActivity.visible = true;
        UsPushService.take(context, new JSONObject().put("kind", "game_move").put("title", "Sara").put("body", "Your move").put("tag", "duo-game_move-1"));
        assertEquals(0, context.getSystemService(NotificationManager.class).getActiveNotifications().length);
    }

    @Test
    public void aPhotoIsKeptAndDroppedWithItsPost() {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        plate().compress(Bitmap.CompressFormat.JPEG, 90, out);
        UsStore.put(context, "photo", "", null, "2026-12-23T11:00:00+00:00", out.toByteArray());
        assertNotNull(CountdownWidget.scene(context, LocalDate.parse("2026-12-23")).photo);
        UsStore.put(context, "photo", "", null, "2026-12-23T12:00:00+00:00", null);
        assertNull(CountdownWidget.scene(context, LocalDate.parse("2026-12-23")).kind);
        UsStore.clear(context, false);
        assertFalse(CountdownWidget.scene(context, LocalDate.parse("2026-12-23")).camera);
    }

    @Test
    public void countsTheDays() {
        context.getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE).edit().putString("wedding", "2027-03-27").putString("lang", "ar").commit();
        UsPicture.Scene s = CountdownWidget.scene(context, LocalDate.parse("2026-12-23"));
        assertEquals(Integer.valueOf(94), s.days);
        assertTrue(s.rtl);
        assertEquals("أيام على الزفاف", CountdownWidget.scene(context, LocalDate.parse("2027-03-20")).daysLabel);
    }

    @Test
    public void countsDaysInArabic() {
        assertEquals("يوم", CountdownWidget.dayWord(1));
        assertEquals("يومان", CountdownWidget.dayWord(2));
        for (int n : new int[] { 3, 7, 10, 103, 110 }) assertEquals("أيام", CountdownWidget.dayWord(n));
        for (int n : new int[] { 11, 20, 94, 99, 111 }) assertEquals("يومًا", CountdownWidget.dayWord(n));
        for (int n : new int[] { 100, 101, 102, 200 }) assertEquals("يوم", CountdownWidget.dayWord(n));
    }
}
