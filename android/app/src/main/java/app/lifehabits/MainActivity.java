package app.lifehabits;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Whether Life is in front right now. A push then changes the screen instead of ringing. */
    static volatile boolean visible = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Local plugins register before the bridge starts.
        registerPlugin(WidgetPlugin.class);
        registerPlugin(UpdatePlugin.class);
        registerPlugin(DuoPush.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        WidgetPlugin.offerLaunch(getIntent());
        // Coming back from the recent apps list repeats the old intent: that isn't a new tap.
        if (savedInstanceState == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) DuoPush.offerGo(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Launcher shortcuts, the widget and notifications reuse the running app (singleTask).
        WidgetPlugin.offerLaunch(intent);
        DuoPush.offerGo(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        visible = true;
        UsPushService.clear(this);
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }
}
