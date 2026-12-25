"use client";
import { show, type Over } from "@/lib/duo/overlay";
import { Pan } from "./parts";
import { Plate } from "./Plates";
import { Ask } from "./Question";
import { DuelOver } from "./Duel";
import { Goals } from "./GoalRoad";
import { Jobs } from "./Jobs";
import { Album, Week } from "./Album";
import { DayPage } from "./Day";
import { ShareList } from "./log/AskShare";
import { CakeGame } from "./cake/Cake";
import { Morning, Night } from "./night/Night";
import { Habits } from "./habits/Habits";
import { Evening } from "./evening/Evening";
import { Story } from "./story/Story";
import { Stat } from "./health/Stat";
import { Links } from "./health/Together";
import { Shelf } from "./health/Shelf";
import { Table } from "./food/Table";
import { Calm } from "./calm/Calm";
import { Month } from "./story/Month";
import { Letters } from "./onward/Letters";
import { Numbers } from "./onward/Numbers";
import { TheDay } from "./onward/TheDay";
import { House, Trip } from "./onward/Things";
import { Votes } from "./onward/Votes";
import { Wardrobe } from "./onward/Wardrobe";
import type { Us } from "./useUs";

/** Every full-screen page. `Overlays` fetches this file by itself, after Home is up. */
export function OverPage({ over, us }: { over: Over; us: Us }) {
  const close = () => show(null);
  // Habits and numbers belong to one person, so they open on a phone that isn't paired too.
  if (over.k === "habits") return <Habits key={over.id ?? "all"} us={us} id={over.id} close={close} />;
  if (over.k === "evening") return <Evening us={us} day={over.day} close={close} />;
  if (over.k === "story") return <Story us={us} day={over.day} close={close} />;
  if (over.k === "month") return <Month us={us} start={over.start} close={close} />;
  if (over.k === "table") return <Table us={us} close={close} />;
  if (over.k === "calm") return <Calm us={us} go={over.go} close={close} />;
  if (over.k === "shelf") return <Shelf us={us} close={close} />;
  if (over.k === "links") return <Links us={us} close={close} />;
  if (over.k === "stat") return <Stat us={us} id={over.id} close={close} />;
  if (us.s.phase !== "paired") return null;
  switch (over.k) {
    case "plate": return <Plate key={over.day + over.slot} us={us} day={over.day} slot={over.slot} first={over.file} close={close} />;
    case "question": return <Ask us={us} day={over.day} close={close} />;
    case "duel": return <DuelOver us={us} close={close} />;
    case "jobs": return <Jobs us={us} close={close} />;
    case "cake": return <CakeGame key={over.job} us={us} job={over.job} close={close} />;
    case "night": return <Night us={us} close={close} />;
    case "morning": return <Morning key={over.post} us={us} id={over.post} close={close} />;
    case "goal": return <Goals key={over.id ?? "all"} us={us} id={over.id} close={close} />;
    case "album": return <Album us={us} close={close} />;
    case "day": return <DayPage key={over.day} us={us} day={over.day} close={close} />;
    case "week": return <Week us={us} close={close} />;
    case "wear": return <Wardrobe us={us} them={over.them} close={close} />;
    case "vote": return <Votes key={over.id ?? "all"} us={us} id={over.id} close={close} />;
    case "letters": return <Letters us={us} close={close} />;
    case "trip": return <Trip us={us} first={over.list} close={close} />;
    case "house": return <House us={us} close={close} />;
    case "theday": return <TheDay us={us} close={close} />;
    case "numbers": return <Numbers us={us} close={close} />;
    case "share": return <Pan title={us.wt("me.sees")} onClose={close}><ShareList us={us} /></Pan>;
  }
}
