import { localDate, offset, weekday, dateOf, setWeekly } from "./calendar";
import { type Session, start, newSet } from "./session";
import type { Journal } from "./data";
export const ranges = ["Week", "Month", "Year", "All"] as const;
export type RangeName = (typeof ranges)[number];
export function periodStart(range: RangeName, today: string) {
  switch (range) {
    case "Week":
      return offset(today, -weekday(today));
    case "Month":
      return today.slice(0, 7) + "-01";
    case "Year":
      return today.slice(0, 4) + "-01-01";
    case "All":
      return "";
  }
}
export function activity(history: Session[], range: RangeName, today: string) {
  const from = periodStart(range, today);
  return history
    .map((session) => ({ session, day: localDate(new Date(session.started)) }))
    .filter((r) => r.day >= from && r.day <= today && r.session.ended !== null)
    .map((r) => ({
      ...r,
      sets: r.session.blocks.flatMap((block) =>
        block.sets
          .filter((x) => x.completed && x.type !== "Warm-up")
          .map((entry) => ({ block, entry })),
      ),
    }))
    .filter((r) => r.sets.length > 0)
    .sort((a, b) => a.session.started - b.session.started);
}
export function groupRows(rows: { day: string }[], unit: "Week" | "Month") {
  const groups = new Map<string, string[]>();
  for (const { day } of rows) {
    const key = unit === "Week" ? periodStart("Week", day) : day.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(day);
  }
  return Array.from(groups, ([label, items]) => [label, items.length] as const);
}
// Only called when creating a new demo database.
export function seedDemo(j: Journal) {
  if (j.mode !== "demo") throw Error("Samples are restricted to demo mode.");
  const today = localDate();
  const first = offset(today, -56);
  for (const [i, d] of [0, 1, 3, 5].entries())
    setWeekly(j.calendar, first, d, j.routines[i]);
  for (let n = 1; n <= 56; n++) {
    const day = offset(today, -n);
    const index = [0, 1, 3, 5].indexOf(weekday(day));
    if (index < 0 || n === 16 || n === 26 || n === 40) continue;
    const s = start(j, j.routines[index]);
    s.started = dateOf(day).getTime();
    s.ended = s.started + 2700000;
    for (const [i, b] of s.blocks.entries()) {
      b.sets = [0, 1, 2].map((k) => ({
        ...newSet(),
        completed: true,
        first: String(
          [50, 35, 15, 10, 20][i] + 2.5 * Math.floor((56 - n) / 14),
        ),
        second: String(10 - k),
      }));
    }
    j.history.push(s);
  }
}
