package app.lifehabits;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.RemoteInput;

/** Captures Android inline notification reply text and queues it in QuickStore until the app opens. */
public class QuickReplyReceiver extends BroadcastReceiver {

    static final String KEY_REPLY = "life_quick_reply";

    @Override
    public void onReceive(Context context, Intent intent) {
        Bundle input = RemoteInput.getResultsFromIntent(intent);
        if (input == null) return;
        CharSequence text = input.getCharSequence(KEY_REPLY);
        if (text == null || text.toString().trim().isEmpty()) return;
        String clean = text.toString().trim();
        QuickStore.addReply(context, clean);
        NotificationManagerCompat.from(context).cancel("duo-chat", 7);
    }
}
