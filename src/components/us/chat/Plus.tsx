"use client";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { show } from "@/lib/duo/overlay";
import { slotAt } from "@/lib/duo/rules";
import { Icon, type IconName } from "../../Icon";
import { Bean } from "../Bean";
import { LidArt } from "../cake/art";
import { GameArt } from "../games/art";
import { Pan, PickPhoto } from "../parts";
import { HangerArt, TimeArt, VoteArt } from "../onward/art";
import { useNight, type Us } from "../useUs";

/** Everything there is to send or start from the chat. */
export function Plus({ us, onClose, onPick, onFaces }: { us: Us; onClose: () => void; onPick: (b: Blob) => void; onFaces: () => void }) {
  const { w, today, myRole } = us;
  const router = useRouter();
  const night = useNight(us);
  const art = (name: IconName): ReactNode => <Icon name={name} className="size-8" />;
  const go = (f: () => void) => () => { onClose(); f(); };
  const pick = (b: Blob) => { onClose(); onPick(b); };
  return (
    <Pan onClose={onClose}>
      <div className="c-plus">
        <PickPhoto className="u-skybg" many onPick={pick}><i>{art("image")}</i><b>{w("chat.photos")}</b></PickPhoto>
        <PickPhoto className="u-blue" camera onPick={pick}><i>{art("camera")}</i><b>{w("chat.shoot")}</b></PickPhoto>
        <button className="u-sun" onClick={go(onFaces)}><i><Bean role={myRole} face="laugh" size={52} bust /></i><b>{w("chat.stickers")}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "vote" }))}><i><VoteArt size={46} /></i><b>{w("vote")}</b></button>
        <button className="u-mist" onClick={go(() => show({ k: "letters" }))}><i><TimeArt size={46} /></i><b>{w("later")}</b></button>
        <button className="u-skybg" onClick={go(() => show({ k: "wear", them: true }))}><i><HangerArt size={46} /></i><b>{w("wear")}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "question", day: today }))}><i>{art("mail")}</i><b>{w("q.title")}</b></button>
        <button className="u-mist" onClick={go(() => show({ k: "plate", day: today, slot: slotAt(new Date().getHours()) }))}><i><LidArt role={myRole} size={52} /></i><b>{w("plate.hide")}</b></button>
        <button className="u-skybg" onClick={go(() => router.push("/play"))}><i><GameArt kind="four" size={40} /></i><b>{w("tab.play")}</b></button>
        <button className="u-sun" onClick={go(() => show({ k: "jobs" }))}><i>{art("list")}</i><b>{w("jobs")}</b></button>
        <button className="u-coral" onClick={go(() => show({ k: "duel" }))}><i><GameArt kind="tug" size={40} /></i><b>{w("duel")}</b></button>
        {night?.late
          ? <button className="u-blue" onClick={go(() => show({ k: "night" }))}><i>{art("moon")}</i><b>{w("night")}</b></button>
          : <button className="u-blue" onClick={go(() => show({ k: "album" }))}><i>{art("heart")}</i><b>{w("album")}</b></button>}
      </div>
    </Pan>
  );
}
