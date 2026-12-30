"use client";
import { show } from "@/lib/duo/overlay";
import type { NightView } from "@/lib/duo/night";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { House, Letter, Moon, StarSheets } from "./art";

const open = () => show({ k: "night" });
/** Late: two houses under one moon, and whose light is still on. */
export function NightLead({ us, n }: { us: Us; n: NightView }) {
  const { wt, theirRole, myRole, dir } = us;
  const X = (x: number) => (dir === "rtl" ? 390 - x : x);
  return (
    <button data-paper className="n-lead nt-lead" onClick={open}>
      <svg viewBox="0 0 390 214" aria-hidden>
        <Moon x={195} y={50} r={21} />
        <path d="M0 176Q120 140 230 162T390 152V214H0Z" fill="#2f6b5c" />
        <House x={X(94)} y={186} size={1.040} role={theirRole} face={n.theirs ? "sleep" : "calm"} lit={!n.theirs} />
        <House x={X(296)} y={186} size={1.040} role={myRole} face={n.mine ? "sleep" : "calm"} lit={!n.mine} />
        <path d="M0 188Q180 172 390 190V214H0Z" fill="#3f8a6c" />
      </svg>
      <StarSheets view="0 0 390 214" at={[[34, 40], [96, 24], [150, 62], [246, 30], [300, 66], [360, 34], [204, 96]]} />
      <span className="nt-foot"><b className="u-h">{wt("night")}</b>{n.waits ? <span className="nt-mail"><Letter role={theirRole} size={46} /></span> : null}</span>
      <span className="n-hidden">{n.waits ? wt("night.got") : n.theirs ? wt("night.bed") : ""}</span>
    </button>
  );
}
export function NightTile({ us, n }: { us: Us; n: NightView }) {
  const { w, wt, myRole, theirRole } = us;
  return (
    <button data-paper className="u-tile n-tile nt-tile" onClick={open} data-news={n.waits || undefined}>
      <span className="n-art"><svg viewBox="0 0 64 52" width={64} height={52} aria-hidden><Moon x={26} y={26} r={21} /><circle cx={52} cy={12} r={2.500} fill="#fff1c2" /><circle cx={56} cy={34} r={2} fill="#fff1c2" /></svg></span>
      <h2 className="u-h2">{n.mine ? w("night.said") : wt("night")}</h2>
      {n.waits ? <span className="nt-mail n-corner"><Letter role={theirRole} size={44} /></span> : <Bean role={n.theirs ? theirRole : myRole} face={n.theirs || n.mine ? "sleep" : "wink"} look={-3} size={58} bust className="n-corner" />}
      {n.waits ? <small className="n-hidden">{wt("night.got")}</small> : null}
    </button>
  );
}
