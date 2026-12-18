package app.lifehabits;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Shows a reminder when its alarm fires, and takes the tap on its button. */
public class ReminderReceiver extends BroadcastReceiver {

    static final String ACTION_FIRE = "app.lifehabits.REMINDER_FIRE";
    static final String ACTION_DONE = "app.lifehabits.REMINDER_DONE";
    static final String ACTION_WATER = "app.lifehabits.REMINDER_WATER";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String id = intent.getStringExtra("id");
        int nid = LifeReminders.code(id == null ? "" : id);
        String day = intent.getStringExtra("day");
        if (day == null || !day.matches("\\d{4}-\\d{2}-\\d{2}")) day = QuickStore.today();
        NotificationManager nm = context.getSystemService(NotificationManager.class);

        switch (intent.getAction()) {
            case ACTION_DONE:
                QuickStore.addDone(context, intent.getStringExtra("habitId"), day);
                if (nm != null) nm.cancel(nid);
                return;
            case ACTION_WATER:
                QuickStore.addWater(context, day);
                if (nm != null) nm.cancel(nid);
                return;
            case ACTION_FIRE:
                show(context, intent, nid, day, nm);
                return;
            default:
        }
    }

    private void show(Context context, Intent intent, int nid, String day, NotificationManager nm) {
        if (nm == null) return;
        LifeReminders.ensureChannel(context);
        String kind = intent.getStringExtra("kind");
        Intent open = new Intent(context, MainActivity.class);
        if ("checkin".equals(kind)) open.setAction("app.lifehabits.QUICK_CHECKIN");
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, nid, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = new Notification.Builder(context, LifeReminders.CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_life)
            .setContentTitle(intent.getStringExtra("title"))
            .setContentText(intent.getStringExtra("body"))
            .setContentIntent(tap)
            .setAutoCancel(true);

        String button = intent.getStringExtra("button");
        if (button != null && !button.isEmpty()) {
            String action = "water".equals(kind) ? ACTION_WATER : "habit".equals(kind) ? ACTION_DONE : null;
            if (action != null) {
                Intent act = new Intent(context, ReminderReceiver.class).setAction(action);
                act.putExtra("id", intent.getStringExtra("id"));
                act.putExtra("habitId", intent.getStringExtra("habitId"));
                act.putExtra("day", day);
                PendingIntent pi = PendingIntent.getBroadcast(context, nid + 1, act, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                b.addAction(new Notification.Action.Builder(null, button, pi).build());
            }
        }
        try {
            nm.notify(nid, b.build());
        } catch (SecurityException e) {
            // Notifications aren't allowed on this phone: nothing to show.
        }
    }
}
