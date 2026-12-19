package app.lifehabits;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;

/**
 * Home screen widget: the wedding countdown in big gold digits, and today's list progress.
 * The site sends the wedding date and progress through WidgetPlugin; the widget counts the days itself,
 * so the number stays right even when the app hasn't been opened.
 */
public class CountdownWidget extends AppWidgetProvider {

    static final String PREFS = "life_widget";

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) manager.updateAppWidget(id, render(context));
    }

    /** Redraw every placed widget, e.g. after the app sent new numbers. */
    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, CountdownWidget.class));
        if (ids.length > 0) manager.updateAppWidget(ids, render(context));
    }

    static RemoteViews render(Context context) {
        SharedPreferences p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean ar = "ar".equals(p.getString("lang", "en"));
        String wedding = p.getString("wedding", null);
        int done = p.getInt("done", -1);
        int total = p.getInt("total", 0);
        String name = p.getString("falcon", "");
        if (name.isEmpty() || "Saqr".equalsIgnoreCase(name) || "صقر".equals(name)) name = ar ? "بسبس" : "Bisbis";

        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_countdown);

        String big;
        String label;
        boolean groom = false;
        if (wedding == null) {
            big = "💍";
            label = ar ? "افتح Life ليبدأ العدّ" : "Open Life to start the countdown";
        } else {
            long left;
            try {
                left = ChronoUnit.DAYS.between(LocalDate.now(), LocalDate.parse(wedding));
            } catch (DateTimeParseException e) {
                left = 0;
            }
            // The last week he wears the tux, like in the app.
            groom = left <= 7 && left >= -1;
            if (left > 1) {
                big = String.valueOf(left);
                label = ar ? "يومًا حتى الزفاف" : "days to the wedding";
            } else if (left == 1) {
                big = ar ? "غدًا" : "Tomorrow";
                label = ar ? "نم مبكرًا الليلة" : "Early night tonight";
            } else if (left == 0) {
                big = ar ? "اليوم" : "Today";
                label = ar ? "مبارك 💍" : "Congratulations 💍";
            } else {
                big = "💍";
                label = ar ? "متزوجان" : "Married";
            }
        }
        v.setImageViewResource(R.id.widget_falcon, groom ? R.drawable.widget_falcon_groom : R.drawable.widget_falcon);
        v.setTextViewText(R.id.widget_days, big);
        v.setTextViewText(R.id.widget_label, label);

        if (done >= 0 && total > 0) {
            String line = ar ? (name + ": " + done + " من " + total + " اليوم") : (name + ": " + done + " of " + total + " today");
            v.setTextViewText(R.id.widget_today, line);
            v.setViewVisibility(R.id.widget_today, View.VISIBLE);
            v.setProgressBar(R.id.widget_bar, total, done, false);
            v.setViewVisibility(R.id.widget_bar, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.widget_today, View.GONE);
            v.setViewVisibility(R.id.widget_bar, View.GONE);
        }

        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_root, tap);
        return v;
    }
}
