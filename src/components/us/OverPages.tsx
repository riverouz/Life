"use client";
import dynamic from "next/dynamic";
import { show, type Over } from "@/lib/duo/overlay";
import { Pan } from "./parts";
import { ShareList } from "./log/AskShare";
import type { Us } from "./useUs";

const Plate = dynamic(() => import("./Plates").then((m) => m.Plate), { ssr: false });
const Ask = dynamic(() => import("./Question").then((m) => m.Ask), { ssr: false });
const DuelOver = dynamic(() => import("./Duel").then((m) => m.DuelOver), { ssr: false });
const Goals = dynamic(() => import("./GoalRoad").then((m) => m.Goals), { ssr: false });
const Jobs = dynamic(() => import("./Jobs").then((m) => m.Jobs), { ssr: false });
const Album = dynamic(() => import("./Album").then((m) => m.Album), { ssr: false });
const Week = dynamic(() => import("./Album").then((m) => m.Week), { ssr: false });
const DayPage = dynamic(() => import("./Day").then((m) => m.DayPage), { ssr: false });
const CakeGame = dynamic(() => import("./cake/Cake").then((m) => m.CakeGame), { ssr: false });
const Night = dynamic(() => import("./night/Night").then((m) => m.Night), { ssr: false });
const Morning = dynamic(() => import("./night/Night").then((m) => m.Morning), { ssr: false });
const Habits = dynamic(() => import("./habits/Habits").then((m) => m.Habits), { ssr: false });
const Evening = dynamic(() => import("./evening/Evening").then((m) => m.Evening), { ssr: false });
const Story = dynamic(() => import("./story/Story").then((m) => m.Story), { ssr: false });
const Stat = dynamic(() => import("./health/Stat").then((m) => m.Stat), { ssr: false });
const Links = dynamic(() => import("./health/Together").then((m) => m.Links), { ssr: false });
const Shelf = dynamic(() => import("./health/Shelf").then((m) => m.Shelf), { ssr: false });
const Table = dynamic(() => import("./food/Table").then((m) => m.Table), { ssr: false });
const Calm = dynamic(() => import("./calm/Calm").then((m) => m.Calm), { ssr: false });
const Month = dynamic(() => import("./story/Month").then((m) => m.Month), { ssr: false });
const Letters = dynamic(() => import("./onward/Letters").then((m) => m.Letters), { ssr: false });
const Numbers = dynamic(() => import("./onward/Numbers").then((m) => m.Numbers), { ssr: false });
const TheDay = dynamic(() => import("./onward/TheDay").then((m) => m.TheDay), { ssr: false });
const Trip = dynamic(() => import("./onward/Things").then((m) => m.Trip), { ssr: false });
const House = dynamic(() => import("./onward/Things").then((m) => m.House), { ssr: false });
const Votes = dynamic(() => import("./onward/Votes").then((m) => m.Votes), { ssr: false });
const Wardrobe = dynamic(() => import("./onward/Wardrobe").then((m) => m.Wardrobe), { ssr: false });
const Spotlight = dynamic(() => import("./Spotlight").then((m) => m.Spotlight), { ssr: false });
const PeaHome = dynamic(() => import("./onward/PeaHome").then((m) => m.PeaHome), { ssr: false });
const LoveJar = dynamic(() => import("./onward/LoveJar").then((m) => m.LoveJar), { ssr: false });
const Spinner = dynamic(() => import("./onward/Spinner").then((m) => m.Spinner), { ssr: false });
const Couch = dynamic(() => import("./onward/Couch").then((m) => m.Couch), { ssr: false });
const OurDates = dynamic(() => import("./onward/OurDates").then((m) => m.OurDates), { ssr: false });

/** Every full-screen page, split lazily by domain so Home stays lightweight. */
export function OverPage({ over, us }: { over: Over; us: Us }) {
  const close = () => show(null);
  if (over.k === "search") return <Spotlight us={us} close={close} />;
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
  if (over.k === "room") return <PeaHome us={us} close={close} />;
  if (over.k === "jar") return <LoveJar us={us} close={close} />;
  if (over.k === "spinner") return <Spinner us={us} close={close} />;
  if (over.k === "couch") return <Couch us={us} close={close} />;
  if (over.k === "dates") return <OurDates us={us} close={close} />;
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
