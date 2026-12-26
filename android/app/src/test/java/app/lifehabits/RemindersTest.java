package app.lifehabits;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.shadow.api.Shadow;
import org.robolectric.annotation.Config;
import org.robolectric.shadows.ShadowAlarmManager;
import org.robolectric.shadows.ShadowNotificationManager;
import org.robolectric.shadows.ShadowPendingIntent;

/** Reminders and their buttons, on Android's own code: what "Later" puts off comes back once. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 35, application = android.app.Application.class)
public class RemindersTest {

    private static final long MIN = 60_000L;
    private static final long HOUR = 60 * MIN;
    private static final String ID = "h-walk-2026-12-26";

    private Context context;
    private long now;

    @Before
    public void start() {
        context = RuntimeEnvironment.getApplication();
        context.getSharedPreferences(LifeReminders.PREFS, Context.MODE_PRIVATE).edit().clear().commit();
        context.getSharedPreferences(QuickStore.PREFS, Context.MODE_PRIVATE).edit().clear().commit();
        now = System.currentTimeMillis();
    }

    // ---------------------------------------------------------------- helpers

    private JSONObject habit(String id, long at) throws Exception {
        return new JSONObject().put("id", id).put("at", at).put("title", "🚶 Walk").put("body", "Due now.").put("kind", "habit").put("habitId", "walk").put("day", "2026-12-26")
            .put("button", "Done").put("later", "Later").put("laterMin", 60).put("laterBy", now + 8 * HOUR).put("laterNext", now + 16 * HOUR)
            .put("laterBody", "Back, as you asked.").put("laterMorning", "From last night.");
    }

    private static JSONArray list(Object... all) {
        JSONArray a = new JSONArray();
        for (Object o : all) a.put(o);
        return a;
    }

    private void send(Intent i) {
        new ReminderReceiver().onReceive(context, i);
    }

    // Shadow.extract, not Shadows.shadowOf: javac reads every shadowOf overload, and one names a
    // class (FingerprintManager) that compileSdk 37 no longer has.
    private static ShadowAlarmManager alarmShadow(AlarmManager am) {
        return Shadow.extract(am);
    }

    private static Intent saved(PendingIntent p) {
        return ((ShadowPendingIntent) Shadow.extract(p)).getSavedIntent();
    }

    private List<ShadowAlarmManager.ScheduledAlarm> alarms(String action) {
        List<ShadowAlarmManager.ScheduledAlarm> out = new ArrayList<>();
        for (ShadowAlarmManager.ScheduledAlarm a : alarmShadow(context.getSystemService(AlarmManager.class)).getScheduledAlarms()) {
            if (action.equals(saved(a.operation).getAction())) out.add(a);
        }
        return out;
    }

    /** The clock reaches this alarm: Android drops it and sends what it holds. */
    private void ring(ShadowAlarmManager.ScheduledAlarm a) {
        Intent i = saved(a.operation);
        context.getSystemService(AlarmManager.class).cancel(a.operation);
        send(i);
    }

    private List<Notification> shade() {
        return ((ShadowNotificationManager) Shadow.extract(context.getSystemService(NotificationManager.class))).getAllNotifications();
    }

    private void press(Notification n, String label) {
        for (Notification.Action a : n.actions) if (label.contentEquals(a.title)) {
            send(saved(a.actionIntent));
            return;
        }
        throw new AssertionError("No button " + label);
    }

    private static String text(Notification n) {
        return String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));
    }

    private void showWalk() throws Exception {
        LifeReminders.replace(context, list(habit(ID, now + MIN)), list(ID));
        ring(alarms(ReminderReceiver.ACTION_FIRE).get(0));
        assertEquals(1, shade().size());
    }

    // ---------------------------------------------------------------- checks

    @Test
    public void laterComesBackOnceAnHourOnWithBothButtons() throws Exception {
        showWalk();
        assertEquals(2, shade().get(0).actions.length);
        press(shade().get(0), "Later");
        assertTrue("it stayed in the shade", shade().isEmpty());
        assertEquals("[]", QuickStore.take(context));
        List<ShadowAlarmManager.ScheduledAlarm> back = alarms(ReminderReceiver.ACTION_BACK);
        assertEquals(1, back.size());
        assertEquals(now + HOUR, back.get(0).getTriggerAtMs(), 30_000);
        Intent again = saved(back.get(0).operation);
        ring(back.get(0));
        assertEquals(1, shade().size());
        assertEquals("Back, as you asked.", text(shade().get(0)));
        assertEquals(2, shade().get(0).actions.length);
        // A second delivery of the same alarm shows nothing more.
        context.getSystemService(NotificationManager.class).cancelAll();
        send(again);
        assertTrue(shade().isEmpty());
        assertTrue(alarms(ReminderReceiver.ACTION_BACK).isEmpty());
    }

    @Test
    public void doneAfterLaterCountsForItsOwnDay() throws Exception {
        showWalk();
        press(shade().get(0), "Later");
        ring(alarms(ReminderReceiver.ACTION_BACK).get(0));
        press(shade().get(0), "Done");
        assertTrue(shade().isEmpty());
        JSONArray q = new JSONArray(QuickStore.take(context));
        assertEquals(1, q.length());
        assertEquals("walk", q.getJSONObject(0).getString("habitId"));
        assertEquals("2026-12-26", q.getJSONObject(0).getString("day"));
        assertTrue(alarms(ReminderReceiver.ACTION_BACK).isEmpty());
    }

    @Test
    public void laterCanBePressedAgain() throws Exception {
        showWalk();
        for (int i = 0; i < 3; i++) {
            press(shade().get(0), "Later");
            assertEquals(1, alarms(ReminderReceiver.ACTION_BACK).size());
            ring(alarms(ReminderReceiver.ACTION_BACK).get(0));
            assertEquals(1, shade().size());
        }
    }

    @Test
    public void openingLifeKeepsIt() throws Exception {
        showWalk();
        press(shade().get(0), "Later");
        for (int i = 0; i < 3; i++) LifeReminders.replace(context, list(habit("h-read-2026-12-26", now + 3 * HOUR)), list(ID, "h-read-2026-12-26"));
        assertEquals(1, alarms(ReminderReceiver.ACTION_BACK).size());
        assertEquals(1, alarms(ReminderReceiver.ACTION_FIRE).size());
        ring(alarms(ReminderReceiver.ACTION_BACK).get(0));
        assertEquals(1, shade().size());
    }

    @Test
    public void tickedInLifeItNeverComesBack() throws Exception {
        showWalk();
        press(shade().get(0), "Later");
        Intent late = saved(alarms(ReminderReceiver.ACTION_BACK).get(0).operation);
        LifeReminders.replace(context, list(), list());
        assertTrue(alarms(ReminderReceiver.ACTION_BACK).isEmpty());
        send(late); // on its way already when the tick came
        assertTrue(shade().isEmpty());
    }

    @Test
    public void tickedInLifeItLeavesTheShade() throws Exception {
        showWalk();
        LifeReminders.replace(context, list(), list(ID));
        assertEquals("still open, still there", 1, shade().size());
        LifeReminders.replace(context, list(), list());
        assertTrue(shade().isEmpty());
    }

    @Test
    public void aNewTimeForItTakesItsPlace() throws Exception {
        showWalk();
        press(shade().get(0), "Later");
        LifeReminders.replace(context, list(habit(ID, now + 2 * HOUR)), list(ID));
        assertTrue(alarms(ReminderReceiver.ACTION_BACK).isEmpty());
        assertEquals(1, alarms(ReminderReceiver.ACTION_FIRE).size());
    }

    @Test
    public void aRestartKeepsIt() throws Exception {
        LifeReminders.replace(context, list(habit(ID, System.currentTimeMillis() + 500), habit("h-read-2026-12-26", now + 3 * HOUR)), list(ID, "h-read-2026-12-26"));
        Thread.sleep(600); // its first time has really passed when the phone restarts
        ring(alarms(ReminderReceiver.ACTION_FIRE).get(0));
        press(shade().get(0), "Later");
        long at = alarms(ReminderReceiver.ACTION_BACK).get(0).getTriggerAtMs();
        dropAlarms();
        new BootReceiver().onReceive(context, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(1, alarms(ReminderReceiver.ACTION_FIRE).size());
        assertEquals(1, alarms(ReminderReceiver.ACTION_BACK).size());
        assertEquals(at, alarms(ReminderReceiver.ACTION_BACK).get(0).getTriggerAtMs());
    }

    @Test
    public void aPhoneThatWasOffAtItsTimeStillBringsIt() throws Exception {
        JSONObject missed = habit(ID, now - 20 * MIN);
        context.getSharedPreferences(LifeReminders.PREFS, Context.MODE_PRIVATE).edit().putString("later", list(missed).toString()).commit();
        new BootReceiver().onReceive(context, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(now, alarms(ReminderReceiver.ACTION_BACK).get(0).getTriggerAtMs(), 30_000);
        // Turned on in the night, it waits for the morning.
        dropAlarms();
        missed.put("laterBy", now - HOUR).put("laterNext", now + 5 * HOUR);
        context.getSharedPreferences(LifeReminders.PREFS, Context.MODE_PRIVATE).edit().putString("later", list(missed).toString()).commit();
        new BootReceiver().onReceive(context, new Intent(Intent.ACTION_BOOT_COMPLETED));
        assertEquals(now + 5 * HOUR, alarms(ReminderReceiver.ACTION_BACK).get(0).getTriggerAtMs());
    }

    private void dropAlarms() {
        AlarmManager am = context.getSystemService(AlarmManager.class);
        for (ShadowAlarmManager.ScheduledAlarm a : new ArrayList<>(alarmShadow(am).getScheduledAlarms())) am.cancel(a.operation);
    }

    @Test
    public void neverInTheNight() {
        long bed = 1_800_000_000_000L, wake = bed + 8 * HOUR, day = 24 * HOUR;
        assertEquals("after its wait", bed - 2 * HOUR, LifeReminders.when(bed - 3 * HOUR, HOUR, bed, wake));
        assertEquals("at bedtime", bed, LifeReminders.when(bed - 30 * MIN, HOUR, bed, wake));
        assertEquals("too close to bedtime", wake, LifeReminders.when(bed - 5 * MIN, HOUR, bed, wake));
        assertEquals("in the night", wake, LifeReminders.when(bed + 3 * HOUR, HOUR, bed, wake));
        assertEquals("just before getting up", wake + 55 * MIN, LifeReminders.when(wake - 5 * MIN, HOUR, bed, wake));
        assertEquals("the next day", wake + 5 * HOUR, LifeReminders.when(wake + 4 * HOUR, HOUR, bed, wake));
        assertEquals("the next night", wake + 2 * day, LifeReminders.when(bed + 2 * day + MIN, HOUR, bed, wake));
        assertEquals("no night known", bed + HOUR, LifeReminders.when(bed, HOUR, 0, 0));
        for (long t = bed - 2 * day; t < bed + 4 * day; t += 7 * MIN) {
            long at = LifeReminders.when(t, HOUR, bed, wake), into = Math.floorMod(at - bed, day);
            assertTrue("comes later", at > t);
            assertTrue("in the night, put off at " + (t - bed) / MIN, into == 0 || into >= 8 * HOUR);
        }
    }

    @Test
    public void inTheMorningItSaysWhereItIsFrom() throws Exception {
        JSONObject it = habit(ID, now + MIN).put("laterBy", now + 5 * MIN).put("laterNext", now + 8 * HOUR);
        LifeReminders.replace(context, list(it), list(ID));
        ring(alarms(ReminderReceiver.ACTION_FIRE).get(0));
        press(shade().get(0), "Later");
        assertEquals(now + 8 * HOUR, alarms(ReminderReceiver.ACTION_BACK).get(0).getTriggerAtMs());
        ring(alarms(ReminderReceiver.ACTION_BACK).get(0));
        assertEquals("From last night.", text(shade().get(0)));
    }

    @Test
    public void onlyHabitsGetIt() throws Exception {
        JSONObject water = new JSONObject().put("id", "w-1").put("at", now + MIN).put("title", "Water").put("body", "").put("kind", "water").put("day", "2026-12-26").put("button", "+1 glass");
        JSONObject old = habit(ID, now + MIN); // handed over by a site from before "Later"
        for (String k : new String[] { "later", "laterMin", "laterBy", "laterNext", "laterBody", "laterMorning" }) old.remove(k);
        LifeReminders.replace(context, list(water, old), null);
        for (ShadowAlarmManager.ScheduledAlarm a : alarms(ReminderReceiver.ACTION_FIRE)) ring(a);
        assertEquals(2, shade().size());
        for (Notification n : shade()) assertEquals(1, n.actions.length);
    }

    /** Shown by build 17 and still in the shade after the update: its Done works. */
    @Test
    public void doneFromTheVersionBefore() throws Exception {
        send(new Intent(context, ReminderReceiver.class).setAction(ReminderReceiver.ACTION_DONE).putExtra("id", ID).putExtra("habitId", "walk").putExtra("day", "2026-12-25"));
        assertTrue(QuickStore.take(context).contains("2026-12-25"));
    }
}
