package app.lifehabits;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The site says whether back has something to do inside Life right now: a screen to close or a page
 * to return to. While it doesn't, the phone's own way home runs, with its own animation.
 */
@CapacitorPlugin(name = "LifeBack")
public class BackPlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (getActivity() instanceof MainActivity main) main.runOnUiThread(() -> main.backInside(on));
        call.resolve();
    }
}
