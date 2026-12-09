"use client";

import type { Habit } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { habitStats } from "@/lib/streaks";
import { Card, CardTitle } from "../ui";
import { HabitRow } from "./HabitRow";

export function SupplementsCard({
  items,
  today,
  daysFor,
  onToggle,
}: {
  items: Habit[];
  today: Day;
  daysFor: (id: string) => ReadonlySet<Day>;
  onToggle: (id: string) => void;
}) {
  return (
    <Card>
      <CardTitle>Your list</CardTitle>
      <ul className="space-y-2">
        {items.map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            done={daysFor(habit.id).has(today)}
            stats={habitStats(daysFor(habit.id), habit, today)}
            onToggle={() => onToggle(habit.id)}
          />
        ))}
      </ul>
    </Card>
  );
}
