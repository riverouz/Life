"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addDays } from "@/lib/dates";
import { unsentPhotos } from "@/lib/drafts";
import { markOpen, sawOpen } from "@/lib/duo/lifted";
import { show } from "@/lib/duo/overlay";
import { partOf, revealState } from "@/lib/duo/rules";
import type { MealSlot, Role } from "@/lib/duo/types";
import { keepMeal, seal as underLid } from "@/lib/plates";
import { Icon } from "../Icon";
import { useBackClose, vibrate } from "../ui";
import { Cloche, Duo, type Face } from "./Bean";
import { CrumbArt } from "./cake/art";
import { DishChips } from "./log/Food";
import { BackArrow, Over, Photo, PickPhoto } from "./parts";
import { isStill } from "./pea/stage";
import { Thieves } from "./pea/thieves";
import type { Us } from "./useUs";

/** Where the two of them stand: on the edge between the plates, one in each corner, so both dishes stay in view. */
const EDGE = [0, -90, 390, 316] as const;
const STAND = { mid: 195, ground: 182, apart: 148, size: 0.7 };

type Side = { role: Role; children: ReactNode; photo?: ReactNode; name?: string | null; /** Its lid is on, though this phone knows the photo. */ under?: boolean };
/** `lid`: "shut" while both lids rattle, "up" once they fly, null when there is nothing to lift. */
function Two({ us, title, close, top, bottom, open, bite = null, lid = null, faces, cue, foot }: {
  us: Us; title: string; close: () => void; top: Side; bottom: Side; open: boolean; bite?: Role | null; lid?: "shut" | "up" | null;
  faces: (role: Role) => Face; cue?: { key: string | number; m: "open" | "plate"; who?: Role }; foot?: ReactNode;
}) {
  const { w, dir } = us;
  const [big, setBig] = useState<"top" | "bottom" | null>(null);
  const [left, right] = dir === "rtl" ? [bottom.role, top.role] : [top.role, bottom.role];
  const poked = useRef(-1e4);
  const half = (s: Side, at: "top" | "bottom") => (
    <section className="t-half" data-role={s.role} data-photo={!!s.photo || undefined}>
      {s.photo && (open
        ? <button data-paper className="t-photo u-live" data-bite={(bite === s.role && big !== at) || undefined} aria-pressed={big === at} aria-label={at === "top" ? us.name : w("you")} onClick={() => { vibrate("tick"); setBig(big === at ? null : at); }}>{s.photo}</button>
        : <div className="t-photo u-live" data-under={s.under || undefined}>{s.photo}</div>)}
      {lid && <span className="t-lid u-live" aria-hidden><Cloche role={s.role} size={330} /></span>}
      {s.children}
      {open && !lid && s.name && <b className="t-name">{s.name}</b>}
    </section>
  );
  return (
    <Over
      title={title} tone={`t-over t-${top.role}`} onClose={close}
      head={(leave) => <header className="t-head"><button data-paper className="u-round" onClick={leave} aria-label={w("back")}><BackArrow /></button><h1 className="u-h2">{title}</h1></header>}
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
  const alone = !theirs?.photo || !mine?.photo;
  return (
    <Two
      us={us} title={title} close={close} open bite={!alone ? null : mine?.photo ? myRole : theirRole} faces={() => "happy"}
      top={{ role: theirRole, photo: alone && !theirs?.photo ? undefined : <Photo path={theirs?.photo} alt={name} />, name: theirs?.body, children: alone && !theirs?.photo && <Crumbs say={w("plate.eaten")} /> }}
      bottom={{ role: myRole, photo: alone && !mine?.photo ? undefined : <Photo path={mine?.photo} alt={w("you")} />, name: mine?.body, children: alone && !mine?.photo && <Crumbs say={w("plate.eaten")} /> }}
    />
  );
}

/** The side nobody filled, once the other one was eaten. */
const Crumbs = ({ say }: { say: string }) => <><span className="t-crumbs"><CrumbArt size={210} /></span><b className="t-say">{say}</b></>;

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
  // What was just hidden stays in hand, so the plate never goes blank while the sent one comes back.
  const [hid, setHid] = useState<Blob | null>(null);
  const hidUrl = useMemo(() => (hid ? URL.createObjectURL(hid) : null), [hid]);
  useEffect(() => () => void (hidUrl && URL.revokeObjectURL(hidUrl)), [hidUrl]);
  const [peek, setPeek] = useState(false); // my own lid, up for a look
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const r = s.reveals.find((x) => x.kind === "meal" && x.day === day && x.slot === slot);
  const st = revealState(r, s.me);
  const mine = partOf(s.parts, r, s.me), theirs = partOf(s.parts, r, us.them?.user_id);
  const them = st === "theirs" || st === "open";
  // Alone for too long: the two of them ate it. What's left of it shows, and a tap brings the whole photo back.
  const eaten = st === "eaten";
  // Yesterday's plate still takes a photo while its lid is on.
  const still = day === today || (day === addDays(today, -1) && st === "theirs");

  // The first time this phone sees both photos in, the lids come off in front of it, whoever was second.
  const [lid, setLid] = useState<"shut" | "up" | null>(() => (st === "open" && r && !sawOpen(r.id) && day === today ? "shut" : null));
  const [was, setWas] = useState(st);
  if (st !== was) {
    setWas(st);
    if (st === "open") setLid("shut");
  }
  const ready = st === "open" && !!theirs && lid === "shut";
  useEffect(() => {
    if (!ready || !r) return;
    markOpen(r.id);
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
    if (ok) { setHid(file); setPeek(false); setFile(null); }
  };
  useEffect(() => { if (eaten && r) markOpen(`eaten-${r.id}`); }, [eaten, r]);
  const open = st === "open" || eaten;
  const myPhoto = file && url && !open
    // eslint-disable-next-line @next/next/no-img-element -- a picture still on this phone
    ? <img src={url} alt="" />
    // eslint-disable-next-line @next/next/no-img-element -- the same picture, before it's back from the server
    : hidUrl && !open ? <img src={hidUrl} alt="" /> : mine ? <Photo path={mine.photo} alt={w("you")} /> : undefined;
  // Mine is under its lid until theirs is in. A tap lifts it for me alone.
  const under = !open && !file && (!!mine || !!hid), core = slot === "snack" ? null : slot;
  const faces = (role: Role): Face => (eaten ? (role === theirRole ? "laugh" : "wink") : open ? (lid === "shut" ? "look" : "happy") : role === theirRole ? (them ? "happy" : "calm") : file ? "wink" : mine ? "happy" : "look");

  return (
    <Two
      us={us} title={w(`slot.${slot}`)} close={close} open={open} bite={!eaten ? null : mine ? myRole : theirRole} lid={lid} faces={faces}
      cue={lid === "up" ? { key: `open-${r?.id}`, m: "open" } : undefined}
      top={{
        role: theirRole, name: theirs?.body, photo: open && (!eaten || theirs) ? <Photo path={theirs?.photo} alt={us.name} /> : undefined,
        children: eaten ? !theirs && <Crumbs say={w("plate.eaten")} /> : !open && <><span className="t-dish" data-in={them || undefined}><Cloche role={theirRole} size={270} /></span><b className="t-say">{them ? wt("plate.theirs") : w("plate.wait")}</b></>,
      }}
      bottom={{
        role: myRole, name: mine?.body, photo: myPhoto, under: under && !peek,
        children: eaten ? !mine && <Crumbs say={w("plate.eaten")} /> : under ? (
          <button data-paper className="t-mine u-live" aria-pressed={peek} aria-label={w("plate.peek")} onClick={() => { vibrate("tap"); setPeek(!peek); }}><Cloche role={myRole} size={270} up={peek} /></button>
        ) : !open && !file && still && (
          <div className="t-shoot">
            <PickPhoto camera className="t-cam" label={w("plate.shoot")} onPick={setFile}><Icon name="camera" className="size-14" /></PickPhoto>
            <PickPhoto className="t-gallery" onPick={setFile}>{w("plate.pick")}</PickPhoto>
          </div>
        ),
      }}
      foot={!open && (file || ((mine || hid) && still)) ? (
        <div className="t-foot">
          {file ? (
            <>
              <button data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={() => void seal()}>{st === "theirs" ? w("plate.lift") : w("plate.seal")}</button>
              <PickPhoto camera className="u-round t-redo" label={w("plate.again")} onPick={setFile}><Icon name="camera" className="size-7" /></PickPhoto>
            </>
          ) : core ? (
            <>
              <DishChips day={day} slot={core} />
              <PickPhoto camera className="u-round t-redo" label={w("plate.again")} onPick={setFile}><Icon name="camera" className="size-7" /></PickPhoto>
            </>
          ) : <PickPhoto camera className="u-btn t-again" onPick={setFile}><Icon name="camera" className="size-6" />{w("plate.again")}</PickPhoto>}
        </div>
      ) : open && !lid ? (
        <div className="t-foot" style={{ justifyContent: "center" }}>
          <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "table" }); }}>
            {us.lang === "ar" ? "🍽️ سجل الأكل" : "🍽️ Food Table"}
          </button>
        </div>
      ) : null}
    />
  );
}
