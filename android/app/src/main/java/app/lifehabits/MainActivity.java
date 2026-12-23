package app.lifehabits;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** Whether Life is in front right now. A push then changes the screen instead of ringing. */
    static volatile boolean visible = false;

    /** Asks the page what back should do. True: it did something. Null: the page isn't up yet. */
    static final String ASK = "(function(){try{return window.__lifeBack?window.__lifeBack():null}catch(e){return null}})()";
    private static final long PATIENCE = 3000;
    /** Since when the page owes an answer. A page that stays silent this long doesn't hold anyone in. */
    private long askedAt = 0;
    /** When back came before the page was up. A second one soon after leaves. */
    private long early = 0;

    private final OnBackPressedCallback back = new OnBackPressedCallback(Build.VERSION.SDK_INT < 33) {
        @Override
        public void handleOnBackPressed() {
            long now = SystemClock.elapsedRealtime();
            WebView web = getBridge() == null ? null : getBridge().getWebView();
            if (web == null || (askedAt != 0 && now - askedAt > PATIENCE)) {
                leave();
                return;
            }
            if (askedAt == 0) askedAt = now;
            web.evaluateJavascript(ASK, (answer) -> {
                askedAt = 0;
                if ("null".equals(answer)) {
                    long at = SystemClock.elapsedRealtime();
                    if (early != 0 && at - early < PATIENCE) leave();
                    else early = at;
                } else if (!"true".equals(answer)) leave();
            });
        }
    };

    /** Out of the way, still running, so coming back finds everything as it was. */
    private void leave() {
        askedAt = 0;
        early = 0;
        moveTaskToBack(true);
    }

    /** Whether back belongs to Life right now. Before Android 13 it always asks, since the phone would close Life for good. */
    void backInside(boolean on) {
        back.setEnabled(on || Build.VERSION.SDK_INT < 33);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Local plugins register before the bridge starts.
        registerPlugin(WidgetPlugin.class);
        registerPlugin(UpdatePlugin.class);
        registerPlugin(DuoPush.class);
        registerPlugin(BackPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        getOnBackPressedDispatcher().addCallback(this, back);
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
