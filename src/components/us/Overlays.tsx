"use client";
import { show, useOver } from "@/lib/duo/overlay";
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
import { useUs } from "./useUs";

export function Overlays() {
  const over = useOver();
  const us = useUs();
  if (!over || us.s.phase === "loading") return null;
  if (us.s.phase !== "paired") return null;
  const close = () => show(null);
  switch (over.k) {
    case "plate": return <Plate key={over.day + over.slot} us={us} day={over.day} slot={over.slot} first={over.file} close={close} />;
    case "question": return <Ask us={us} day={over.day} close={close} />;
    case "duel": return <DuelOver us={us} close={close} />;
    case "jobs": return <Jobs us={us} close={close} />;
    case "cake": return <CakeGame key={over.job} us={us} job={over.job} close={close} />;
    case "night": return <Night us={us} close={close} />;
    case "morning": return <Morning key={over.post} us={us} id={over.post} close={close} />;
    case "goal": return <Goals us={us} close={close} />;
    case "album": return <Album us={us} close={close} />;
    case "day": return <DayPage key={over.day} us={us} day={over.day} close={close} />;
    case "week": return <Week us={us} close={close} />;
    case "share": return <Pan title={us.wt("me.sees")} onClose={close}><ShareList us={us} /></Pan>;
  }
}
