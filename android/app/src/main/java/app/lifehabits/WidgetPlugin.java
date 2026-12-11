package app.lifehabits;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the site hand the home screen widget its numbers. Only what the widget shows is kept. */
@CapacitorPlugin(name = "LifeWidget")
public class WidgetPlugin extends Plugin {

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
}
