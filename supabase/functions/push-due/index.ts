import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { allowedPushEndpoint, duePings, type DueHabit } from "./due.ts";

const WINDOW_DAYS = 2;

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ sent: 0 }, 405);
  const secret = req.headers.get("x-cron-secret") ?? "";
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey || !secret) return json({ sent: 0 }, 401);

  const sb = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: secrets, error: secretError } = await sb.rpc("push_secrets", { p_secret: secret });
  const row = Array.isArray(secrets) ? secrets[0] : secrets;
  if (secretError || !row?.vapid_public || !row?.vapid_private) return json({ sent: 0 }, 401);

  webpush.setVapidDetails("https://inzpmviywztnhuvmxbor.supabase.co", row.vapid_public, row.vapid_private);

  const since = new Date(Date.now() - WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10);
  const [settingsRes, habitsRes, subsRes, logsRes, sentRes] = await Promise.all([
    sb.from("settings").select("user_id,timezone,reminders_enabled,supplements_enabled,language"),
    sb.from("habits").select("user_id,id,name,emoji,kind,start_day,remind_at,frequency,every_n,days,archived"),
    sb.from("push_subscriptions").select("user_id,endpoint,p256dh,auth"),
    sb.from("habit_logs").select("user_id,habit_id,day,done").gte("day", since),
    sb.from("push_sent").select("user_id,habit_id,day").gte("day", since),
  ]);
  if (settingsRes.error || habitsRes.error || subsRes.error || logsRes.error || sentRes.error) {
    return json({ sent: 0 }, 500);
  }

  const byUser = new Map<string, { timezone: string; reminders: boolean; supplements: boolean; language: string }>();
  for (const s of settingsRes.data ?? []) {
    byUser.set(s.user_id, {
      timezone: s.timezone || "Asia/Baghdad",
      reminders: s.reminders_enabled !== false,
      supplements: Boolean(s.supplements_enabled),
      language: s.language === "ar" ? "ar" : "en",
    });
  }

  let sent = 0;
  const users = new Set<string>([
    ...(habitsRes.data ?? []).map((h) => h.user_id as string),
    ...(subsRes.data ?? []).map((s) => s.user_id as string),
  ]);

  for (const userId of users) {
    const prefs = byUser.get(userId) ?? { timezone: "Asia/Baghdad", reminders: true, supplements: false, language: "en" };
    const habits: DueHabit[] = (habitsRes.data ?? [])
      .filter((h) => h.user_id === userId)
      .map((h) => ({
        id: h.id,
        name: h.name,
        emoji: h.emoji,
        kind: h.kind,
        startDay: h.start_day,
        remindAt: h.remind_at,
        frequency: h.frequency,
        everyN: h.every_n,
        days: h.days,
        archived: Boolean(h.archived),
      }));
    const doneKeys = new Set(
      (logsRes.data ?? [])
        .filter((l) => l.user_id === userId && l.done)
        .map((l) => `${l.habit_id}|${l.day}`),
    );
    const sentKeys = new Set(
      (sentRes.data ?? []).filter((l) => l.user_id === userId).map((l) => `${l.habit_id}|${l.day}`),
    );
    const pings = duePings({
      now: new Date(),
      timezone: prefs.timezone,
      remindersEnabled: prefs.reminders,
      supplementsEnabled: prefs.supplements,
      habits,
      doneKeys,
      sentKeys,
    });
    const subs = (subsRes.data ?? []).filter((s) => s.user_id === userId && allowedPushEndpoint(s.endpoint));
    if (!pings.length || !subs.length) continue;

    for (const ping of pings) {
      const claim = await sb
        .from("push_sent")
        .insert({ user_id: userId, habit_id: ping.habitId, day: ping.day })
        .select("day");
      if (claim.error || !claim.data?.length) continue;
      let delivered = false;
      for (const sub of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify({ title: ping.title, body: prefs.language === "ar" ? "حان موعدها الآن." : "Due now.", tag: ping.tag, habitId: ping.habitId, day: ping.day, done: prefs.language === "ar" ? "تم" : "Done" }),
            { TTL: 60 * 60 },
          );
          delivered = true;
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await sb.from("push_subscriptions").delete().eq("user_id", userId).eq("endpoint", sub.endpoint);
          }
        }
      }
      if (!delivered) await sb.from("push_sent").delete().eq("user_id", userId).eq("habit_id", ping.habitId).eq("day", ping.day);
      else sent += 1;
    }
  }

  return json({ sent }, 200);
});

function json(body: { sent: number }, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}
