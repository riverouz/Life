"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { clock, onSound, playSound, SOUNDS, soundState, stopSound, TIMERS, type SoundId } from "@/lib/sounds";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../Icon";
import { Card, CardTitle } from "../ui";

const PICTURE: Record<SoundId, IconName> = { rain: "rain", waves: "waves", brown: "hum", fan: "fan" };
const SERVER = { sound: null, endsAt: null };

/** Rain, waves, deep noise or a fan, with a timer that fades out as you fall asleep. */
export function SoundsCard() {
  const { t } = useI18n();
  const st = useSyncExternalStore(onSound, soundState, () => SERVER);
  const [minutes, setMinutes] = useState<number>(30);
  const [now, setNow] = useState(() => Date.now());
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!st.sound) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [st.sound, st.endsAt]);

  const pick = async (id: SoundId) => {
    vibrate("tap");
    if (st.sound === id) return stopSound();
    const ok = await playSound(id, minutes);
    setFailed(!ok);
  };

  return (
    <Card>
      <CardTitle icon="🎧" tone="sleep" sub={st.sound && st.endsAt ? t("snd.left", { t: clock(st.endsAt - now) }) : t("snd.sub")}>
        {t("snd.title")}
      </CardTitle>
      <div className="grid grid-cols-4 gap-2">
        {SOUNDS.map((s) => {
          const on = st.sound === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => void pick(s.id)}
              className={`sound-tile press${on ? " sound-on" : ""}`}
            >
              <Icon name={PICTURE[s.id]} />
              <span className="text-[0.75rem] font-bold">{t(`snd.${s.id}` as Key)}</span>
              {on && (
                <span className="sound-bars" aria-hidden>
                  <i />
                  <i />
                  <i />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-sm text-ink-2">{t("snd.timer")}</span>
        {TIMERS.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={minutes === m}
            onClick={() => {
              setMinutes(m);
              if (st.sound) void playSound(st.sound, m);
            }}
            className={`press min-h-10 rounded-full border px-3 text-sm font-semibold ${minutes === m ? "border-transparent bg-sleep-soft text-sleep" : "border-line"}`}
          >
            {t("snd.min", { n: m })}
          </button>
        ))}
        {st.sound && (
          <button type="button" onClick={() => stopSound()} className="press ms-auto min-h-10 rounded-full px-3 text-sm font-semibold text-ink-2">
            {t("snd.stop")}
          </button>
        )}
      </div>
      <p className="mt-2 text-[0.8125rem] text-ink-3">{failed ? t("snd.fail") : t("snd.hint")}</p>
    </Card>
  );
}
