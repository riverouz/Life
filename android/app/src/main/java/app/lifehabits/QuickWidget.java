package app.lifehabits;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import android.widget.Toast;

/**
 * Quick-log widget: a glass of water is logged right from the home screen (it waits in
 * QuickStore until Life opens); weight, mood and the evening check-in open Life on that sheet.
 */
public class QuickWidget extends AppWidgetProvider {

    static final String ACTION_WATER = "app.lifehabits.WIDGET_WATER";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, render(context));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && ACTION_WATER.equals(intent.getAction())) {
            String day = QuickStore.today();
            QuickStore.addWater(context, day);
            SharedPreferences p = context.getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE);
            int water = day.equals(p.getString("waterDay", "")) ? p.getInt("water", 0) : 0;
            p.edit().putString("waterDay", day).putInt("water", water + 1).apply();
            boolean ar = "ar".equals(p.getString("lang", "en"));
            Toast.makeText(context, ar ? "+1 كوب" : "+1 glass", Toast.LENGTH_SHORT).show();
            refreshAll(context);
            return;
        }
        super.onReceive(context, intent);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, QuickWidget.class));
        if (ids.length > 0) manager.updateAppWidget(ids, render(context));
    }

    static RemoteViews render(Context context) {
        SharedPreferences p = context.getSharedPreferences(CountdownWidget.PREFS, Context.MODE_PRIVATE);
        boolean ar = "ar".equals(p.getString("lang", "en"));
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_quick);

        String day = QuickStore.today();
        int goal = p.getInt("waterGoal", 0);
        if (day.equals(p.getString("waterDay", "")) && goal > 0) {
            int water = p.getInt("water", 0);
            v.setTextViewText(R.id.quick_line, ar ? ("الماء: " + water + " من " + goal + " اليوم") : ("Water: " + water + " of " + goal + " today"));
        } else {
            v.setTextViewText(R.id.quick_line, ar ? "تسجيل سريع" : "Quick log");
        }
        v.setTextViewText(R.id.quick_water_label, ar ? "+1 كوب" : "+1 glass");
        v.setTextViewText(R.id.quick_weight_label, ar ? "الوزن" : "Weight");
        v.setTextViewText(R.id.quick_mood_label, ar ? "المزاج" : "Mood");
        v.setTextViewText(R.id.quick_checkin_label, ar ? "المساء" : "Evening");

        Intent water = new Intent(context, QuickWidget.class).setAction(ACTION_WATER);
        v.setOnClickPendingIntent(R.id.quick_water, PendingIntent.getBroadcast(context, 31, water, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        v.setOnClickPendingIntent(R.id.quick_weight, open(context, "WEIGHT", 32));
        v.setOnClickPendingIntent(R.id.quick_mood, open(context, "MOOD", 33));
        v.setOnClickPendingIntent(R.id.quick_checkin, open(context, "CHECKIN", 34));
        v.setOnClickPendingIntent(R.id.quick_line, open(context, null, 35));
        return v;
    }

    /** Opens Life, on a sheet when one is named (the same actions the launcher shortcuts use). */
    static PendingIntent open(Context context, String what, int code) {
        Intent i = new Intent(context, MainActivity.class);
        if (what != null) i.setAction("app.lifehabits.QUICK_" + what);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
