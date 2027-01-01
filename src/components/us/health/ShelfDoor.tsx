"use client";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { Icon } from "../../Icon";
import { useUs } from "../useUs";
import { useShelf } from "./Shelf";

/** Plan's way to the supplements. */
export function ShelfDoor() {
  const us = useUs(), jars = useShelf(us.today);
  if (!jars?.length) return null;
  return <div className="u"><button type="button" data-paper className="dd-door" onClick={() => { vibrate("tap"); show({ k: "shelf" }); }}><b className="u-grow">{us.w("shelf")}</b><span aria-hidden>{jars.slice(0, 4).map((x) => <i key={x.h.id}>{x.h.emoji}</i>)}</span><Icon name="chevronRight" className="size-6" /></button></div>;
}
