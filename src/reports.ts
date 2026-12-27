import { activity } from "./dashboard";
import { offset, weekday } from "./calendar";
import { isRun } from "./extras";
import { personalBests, totals } from "./stats";
import { cardioTotals } from "./outdoors";
import { workoutMs, type Session } from "./session";

export function heatDays(history: Session[], today: string) {
  const first = offset(today, -364 - weekday(today));
  const counts = new Map<string, string[]>();
  for (const r of activity(history, "All", today)) {
    if (r.day < first) continue;
    const names = counts.get(r.day) ?? [];
    names.push(r.session.name);
    counts.set(r.day, names);
  }
  return Array.from({ length: 365 + weekday(today) }, (_, i) => {
    const day = offset(first, i);
    return { day, names: counts.get(day) ?? [] };
  });
}

// Newest first, from the first counted session to this month.
export function months(history: Session[], today: string) {
  const first = activity(history, "All", today)[0]?.day ?? today;
  const list: string[] = [];
  let [year, month] = today.split("-").map(Number);
  for (;;) {
    const key = year + "-" + String(month).padStart(2, "0");
    list.push(key);
    if (key <= first.slice(0, 7)) return list;
    if (!--month) {
      month = 12;
      year--;
    }
  }
}
export function monthly(history: Session[], month: string, today: string) {
  const rows = activity(history, "All", today).filter(
    (r) => r.day.slice(0, 7) === month,
  );
  const sessions = rows.map((r) => r.session);
  const sets = rows.flatMap((r) => r.sets);
  const top = (names: string[]) => {
    const counts = new Map<string, number>();
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  };
  return {
    sessions: sessions.length,
    days: new Set(rows.map((r) => r.day)).size,
    gym: sessions.filter((s) => !s.outdoor).length,
    sports: sessions.filter((s) => s.outdoor && !isRun(s.name)).length,
    runKm: cardioTotals(sessions.filter((s) => s.outdoor && isRun(s.name))).km,
    duration: sessions.reduce((sum, s) => sum + workoutMs(s, s.ended!), 0),
    records: personalBests(history).timeline.filter(
      (e) => e.day.slice(0, 7) === month && e.day <= today,
    ).length,
    ...totals(sessions),
    exercise: top(sets.map((s) => s.block.name)),
    muscle: top(
      sets.filter((s) => s.block.kind !== "Cardio").map((s) => s.block.group),
    ),
  };
}
export function exerciseSeries(
  history: Session[],
  today: string,
  from: string,
) {
  const groups = new Map<
    string,
    {
      name: string;
      kind: string;
      points: {
        day: string;
        value: number;
        sets: number;
        reps: number;
        volume: number;
        bestMax: number | null;
      }[];
    }
  >();
  for (const { session, day, sets } of activity(history, "All", today)) {
    if (day < from) continue;
    for (const block of session.blocks) {
      const checked = sets.filter((x) => x.block === block).map((s) => s.entry);
      if (!checked.length) continue;
      const id = block.id + ":" + block.kind;
      const one = [{ ...session, blocks: [block] }];
      const summary = totals(one);
      const value =
        block.kind === "Cardio"
          ? cardioTotals(one).minutes
          : block.kind === "Weighted"
            ? summary.volume
            : summary.reps;
      if (!groups.has(id))
        groups.set(id, { name: block.name, kind: block.kind, points: [] });
      const group = groups.get(id)!;
      group.name = block.name;
      group.points.push({ day, value, ...summary });
    }
  }
  return groups;
}
