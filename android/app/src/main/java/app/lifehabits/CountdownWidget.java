package app.lifehabits;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;

/**
 * The home screen widget for the two of them: the partner's latest photo, words or sticker, and the
 * days to the wedding. A push refreshes it with Life closed. The class keeps its first name so a
 * widget already on the home screen turns into this one by itself.
 */
public class CountdownWidget extends AppWidgetProvider {

    static final String PREFS = "life_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, render(context, manager.getAppWidgetOptions(id)));
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        manager.updateAppWidget(id, render(context, options));
    }

    /** Redraw every placed widget, e.g. after a new post or a new date. */
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        for (int id : manager.getAppWidgetIds(new ComponentName(context, CountdownWidget.class))) {
            manager.updateAppWidget(id, render(context, manager.getAppWidgetOptions(id)));
        }
    }

    /** The day after a number in Arabic: 1 يوم, 2 يومان, 3 to 10 أيام, 11 to 99 يومًا, and by the last two digits after that. */
    static String dayWord(int n) {
        int end = n % 100;
        if (n == 2) return "يومان";
        if (end >= 3 && end <= 10) return "أيام";
        if (end >= 11) return "يومًا";
        return "يوم";
    }

    static UsPicture.Scene scene(Context context, LocalDate today) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        SharedPreferences us = UsStore.prefs(context);
        boolean ar = "ar".equals(p.getString("lang", "en"));
        UsPicture.Scene s = new UsPicture.Scene();
        s.rtl = ar;
        s.night = us.getBoolean("night", false);
        s.partnerBride = !"groom".equals(us.getString("role", "bride"));
        s.camera = us.getBoolean("paired", false);
        s.kind = us.getString("kind", null);
        s.text = us.getString("text", "");
        s.face = us.getString("face", "happy");
        if ("photo".equals(s.kind)) {
            s.photo = UsStore.photo(context);
            if (s.photo == null) s.kind = null;
        }
        String wedding = p.getString("wedding", null);
        s.daysLabel = ar ? "افتح life ليبدأ العدّ" : "Open life to start the count";
        if (wedding != null) {
            try {
                long left = ChronoUnit.DAYS.between(today, LocalDate.parse(wedding));
                s.days = (int) Math.abs(left);
                if (left == 0) s.daysLabel = ar ? "اليوم" : "today";
                else if (left < 0) s.daysLabel = ar ? dayWord(s.days) + " معًا" : s.days == 1 ? "day married" : "days married";
                else s.daysLabel = ar ? dayWord(s.days) + " على الزفاف" : left == 1 ? "day to go" : "days to go";
            } catch (DateTimeParseException ignored) {
                // An unreadable date counts as none.
            }
        }
        return s;
    }

    static RemoteViews render(Context context, Bundle options) {
        boolean land = context.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        int w = options == null ? 0 : options.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = options == null ? 0 : options.getInt(land ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        w = Math.max(100, Math.min(w == 0 ? 250 : w, 480));
        h = Math.max(56, Math.min(h == 0 ? 130 : h, 480));

        UsPicture.Scene s = scene(context, LocalDate.now());
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);
        v.setImageViewBitmap(R.id.widget_picture, UsPicture.draw(context, s, w, h, context.getResources().getDisplayMetrics().density));
        String days = s.days == null ? s.daysLabel : s.days + " " + s.daysLabel;
        v.setContentDescription(R.id.widget_picture, s.text.isEmpty() ? days : s.text + ". " + days);
        v.setOnClickPendingIntent(R.id.widget_picture, open(context, s.kind == null ? "/" : "/?go=chat", 1));
        int here = s.rtl ? R.id.widget_camera_left : R.id.widget_camera_right;
        v.setViewVisibility(R.id.widget_camera_left, View.GONE);
        v.setViewVisibility(R.id.widget_camera_right, View.GONE);
        if (s.camera) {
            v.setViewVisibility(here, View.VISIBLE);
            v.setOnClickPendingIntent(here, open(context, "/?go=camera", 2));
        }
        return v;
    }

    static PendingIntent open(Context context, String go, int code) {
        Intent i = new Intent(context, MainActivity.class);
        i.setAction("app.lifehabits.GO").putExtra("go", go);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
