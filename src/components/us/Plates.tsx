"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { unsentPhotos } from "@/lib/drafts";
import { partOf, revealState } from "@/lib/duo/rules";
import type { MealSlot, Role } from "@/lib/duo/types";
import { keepMeal, seal as underLid } from "@/lib/plates";
import { Icon } from "../Icon";
import { useBackClose, vibrate } from "../ui";
import { Cloche, Duo, type Face } from "./Bean";
import { BackArrow, Over, Photo, PickPhoto } from "./parts";
import { isStill } from "./pea/stage";
import { Thieves } from "./pea/thieves";
import type { Us } from "./useUs";

const LIFTED = "life-duo-lifted";
const lifted = (): string[] => { try { return JSON.parse(localStorage.getItem(LIFTED) ?? "[]") as string[]; } catch { return []; } };
const markLifted = (id: string) => { try { localStorage.setItem(LIFTED, JSON.stringify([id, ...lifted().filter((x) => x !== id)].slice(0, 60))); } catch {} };

/** Where the two of them stand: on the edge between the plates, one in each corner, so both dishes stay in view. */
const EDGE = [0, -90, 390, 316] as const;
const STAND = { mid: 195, ground: 182, apart: 148, size: 0.7 };

type Side = { role: Role; children: ReactNode; photo?: ReactNode; name?: string | null };
/** `lid`: "shut" while both lids rattle, "up" once they fly, null when there is nothing to lift. */
function Two({ us, title, close, top, bottom, open, lid = null, faces, cue, foot }: {
  us: Us; title: string; close: () => void; top: Side; bottom: Side; open: boolean; lid?: "shut" | "up" | null;
  faces: (role: Role) => Face; cue?: { key: string | number; m: "open" | "plate"; who?: Role }; foot?: ReactNode;
}) {
  const { w, dir } = us;
  const [big, setBig] = useState<"top" | "bottom" | null>(null);
  const [left, right] = dir === "rtl" ? [bottom.role, top.role] : [top.role, bottom.role];
  const poked = useRef(-1e4);
  const half = (s: Side, at: "top" | "bottom") => (
    <section className="t-half" data-role={s.role} data-photo={!!s.photo || undefined}>
      {s.photo && (open
        ? <button className="t-photo u-live" aria-pressed={big === at} aria-label={at === "top" ? us.name : w("you")} onClick={() => { vibrate("tick"); setBig(big === at ? null : at); }}>{s.photo}</button>
        : <div className="t-photo u-live">{s.photo}</div>)}
      {lid && <span className="t-lid u-live" aria-hidden><Cloche role={s.role} size={330} /></span>}
      {s.children}
      {open && !lid && s.name && <b className="t-name">{s.name}</b>}
    </section>
  );
  return (
    <Over
      title={title} tone={`t-over t-${top.role}`} onClose={close}
      head={(leave) => <header className="t-head"><button className="u-round" onClick={leave} aria-label={w("back")}><BackArrow /></button><h1 className="u-h2">{title}</h1></header>}
    >
      <Shrink on={!!big} back={() => setBig(null)} />
      <div className="t-two u-live" data-big={big ?? undefined} data-lid={lid ?? undefined}>
        {half(top, "top")}
        <div className="t-edge" onClick={(e) => {
          // A tap that isn't on one of the two belongs to the photo behind them.
          if (e.timeStamp - poked.current > 500) document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.closest("button.t-photo"))?.closest<HTMLElement>("button.t-photo")?.click();
        }}><Duo
          box={EDGE} at={STAND} left={left} right={right} faces={[faces(left), faces(right)]} moments={false} as={Thieves} cue={cue} onTouch={() => { poked.current = performance.now(); }}
          tune={(d) => { const t = d as Thieves; t.down = top.role; t.open = open && !lid; t.paper = getComputedStyle(document.documentElement).getPropertyValue("--u-paper").trim() || "#fff"; }}
        /></div>
        {half(bottom, "bottom")}
      </div>
      {foot}
    </Over>
  );
}
/** Back makes a photo small again before it leaves the plates. */
function Shrink({ on, back }: { on: boolean; back: () => void }) {
  useBackClose(on, back);
  return null;
}

/** Two plates that are open for good: from the album, or any day before. */
export function OldPlates({ us, title, theirs, mine, close }: { us: Us; title: string; theirs?: { photo: string | null; body?: string | null }; mine?: { photo: string | null; body?: string | null }; close: () => void }) {
  const { theirRole, myRole, w, name } = us;
  return (
    <Two
      us={us} title={title} close={close} open faces={() => "happy"}
      top={{ role: theirRole, photo: <Photo path={theirs?.photo} alt={name} />, name: theirs?.body, children: null }}
      bottom={{ role: myRole, photo: <Photo path={mine?.photo} alt={w("you")} />, name: mine?.body, children: null }}
    />
  );
}

/** One meal on two plates: theirs above, mine below, and neither photo shows before both are in. */
export function Plate({ us, day, slot, first, close }: { us: Us; day: string; slot: MealSlot; first?: Blob; close: () => void }) {
  const { s, w, wt, myRole, theirRole, tryIt, today } = us;
  const spot = `${day}-${slot}`;
  const [file, setShot] = useState<Blob | null>(() => first ?? unsentPhotos.get(spot) ?? null);
  // A photo that isn't under its lid yet is still here after going back.
  const setFile = (b: Blob | null) => {
    if (b) unsentPhotos.set(spot, b);
    else unsentPhotos.delete(spot);
    setShot(b);
  };
  const [busy, setBusy] = useState(false);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const r = s.reveals.find((x) => x.kind === "meal" && x.day === day && x.slot === slot);
  const st = revealState(r, s.me);
  const mine = partOf(s.parts, r, s.me), theirs = partOf(s.parts, r, us.them?.user_id);
  const them = st === "theirs" || st === "open";

  // The first time this phone sees both photos in, the lids come off in front of it, whoever was second.
  const [lid, setLid] = useState<"shut" | "up" | null>(() => (st === "open" && r && !lifted().includes(r.id) && day === today ? "shut" : null));
  const [was, setWas] = useState(st);
  if (st !== was) {
    setWas(st);
    if (st === "open") setLid("shut");
  }
  const ready = st === "open" && !!theirs && lid === "shut";
  useEffect(() => {
    if (!ready || !r) return;
    markLifted(r.id);
    if (isStill()) {
      const id = setTimeout(() => setLid(null), 0);
      return () => clearTimeout(id);
    }
    vibrate("tick");
    const up = setTimeout(() => { vibrate("done"); setLid("up"); }, 620);
    return () => clearTimeout(up);
  }, [ready, r]);
  useEffect(() => {
    if (lid !== "up") return;
    const id = setTimeout(() => setLid(null), 620);
    return () => clearTimeout(id);
  }, [lid]);

  const seal = async () => {
    if (!file) return;
    setBusy(true);
    const ok = await tryIt(async () => {
      await underLid(day, slot, file);
      // The same photo is the day's meal in the log.
      await keepMeal(day, slot, file, false);
    });
    setBusy(false);
    if (ok) setFile(null);
  };
  const open = st === "open";
  const myPhoto = file && url && !open
    // eslint-disable-next-line @next/next/no-img-element -- a picture still on this phone
    ? <img src={url} alt="" />
    : mine ? <Photo path={mine.photo} alt={w("you")} /> : undefined;
  const faces = (role: Role): Face => (open ? (lid === "shut" ? "look" : "happy") : role === theirRole ? (them ? "happy" : "calm") : file ? "wink" : mine ? "happy" : "look");

  return (
    <Two
      us={us} title={w(`slot.${slot}`)} close={close} open={open} lid={lid} faces={faces}
      cue={lid === "up" ? { key: `open-${r?.id}`, m: "open" } : undefined}
      top={{
        role: theirRole, name: theirs?.body, photo: open ? <Photo path={theirs?.photo} alt={us.name} /> : undefined,
        children: !open && <><span className="t-dish" data-in={them || undefined}><Cloche role={theirRole} size={270} /></span><b className="t-say">{them ? wt("plate.theirs") : w("plate.wait")}</b></>,
      }}
      bottom={{
        role: myRole, name: mine?.body, photo: myPhoto,
        children: !open && !file && !mine && day === today && (
          <div className="t-shoot">
            <PickPhoto camera className="t-cam" label={w("plate.shoot")} onPick={setFile}><Icon name="camera" className="size-14" /></PickPhoto>
            <PickPhoto className="t-gallery" onPick={setFile}>{w("plate.pick")}</PickPhoto>
          </div>
        ),
      }}
      foot={!open && (file || (mine && day === today)) ? (
        <div className="t-foot">
          {file ? (
            <>
              <button className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={() => void seal()}>{st === "theirs" ? w("plate.lift") : w("plate.seal")}</button>
              <PickPhoto camera className="u-round t-redo" label={w("plate.again")} onPick={setFile}><Icon name="camera" className="size-7" /></PickPhoto>
            </>
          ) : <PickPhoto camera className="u-btn t-again" onPick={setFile}><Icon name="camera" className="size-6" />{w("plate.again")}</PickPhoto>}
        </div>
      ) : null}
    />
  );
}
