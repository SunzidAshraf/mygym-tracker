import { loadKg, displayWeight, type Unit } from "./units";
import { type GymSet, summarize } from "./calculations";
import { records, streak, type Lift, type RecordEvent } from "./records";
import type { Block, Entry, Session } from "./session";
import type { Journal } from "./data";
import { localDate, offset, planned } from "./calendar";

const number = (value: string) => Number(value.replace(",", "."));
export function gymSet(block: Block, entry: Entry): GymSet {
  const flags = {
    completed: entry.completed,
    warmup: entry.type === "Warm-up",
  };
  if (block.kind === "Cardio")
    return {
      ...flags,
      kind: "cardio",
      seconds: number(entry.first) * 60,
      km: number(entry.second),
    };
  const reps = number(entry.second);
  if (block.kind === "Weighted")
    return { ...flags, kind: "weighted", kg: loadKg(entry), reps };
  // Assistance is not external weight lifted.
  return { ...flags, kind: "bodyweight", reps };
}
export function totals(sessions: Session[]) {
  return summarize(
    sessions.flatMap((s) =>
      s.blocks.flatMap((b) => b.sets.map((x) => gymSet(b, x))),
    ),
  );
}
export function scheduledStreak(
  j: Journal,
  completedDays: Set<string>,
  today: string,
) {
  if (
    !completedDays.size ||
    (!j.calendar.rules.length && !Object.keys(j.calendar.overrides).length)
  )
    return 0;
  const first = [...completedDays].sort()[0];
  const days: ("completed" | "today" | "missed")[] = [];
  for (let key = today; key >= first; key = offset(key, -1)) {
    if (!planned(j.calendar, key)) continue;
    if (completedDays.has(key)) days.push("completed");
    else if (key === today) days.push("today");
    else {
      days.push("missed");
      break;
    }
  }
  return streak(days.reverse());
}
type Label = { name: string; kind: Block["kind"]; key: string };
export type Milestone = Label &
  RecordEvent & { day: string; sessionId: string };
export function personalBests(history: Session[]) {
  const sessions = history
    .filter((s) => s.ended !== null)
    .sort((a, b) => a.started - b.started);
  const groups = new Map<string, Label & { lifts: Lift[] }>();
  sessions.forEach((session, index) => {
    for (const b of session.blocks) {
      if (b.kind === "Cardio") continue;
      const key = b.id + ":" + b.kind;
      for (const x of b.sets) {
        if (!x.completed || x.type === "Warm-up") continue;
        if (!groups.has(key))
          groups.set(key, { key, name: b.name, kind: b.kind, lifts: [] });
        const group = groups.get(key)!;
        group.name = b.name;
        group.lifts.push({
          session: index,
          exercise: key,
          kg: b.kind === "Bodyweight" ? 0 : loadKg(x),
          reps: number(x.second),
          completed: true,
          warmup: false,
        });
      }
    }
  });
  const timeline: Milestone[] = [];
  const bests = [...groups.values()].map(({ lifts, ...label }) => {
    const result = records(lifts, label.key);
    for (const event of result.events) {
      if (label.kind !== "Weighted" && event.metric !== "reps") continue;
      const s = sessions[event.session];
      timeline.push({
        ...label,
        ...event,
        sessionId: s.id,
        day: localDate(new Date(s.started)),
      });
    }
    return {
      ...label,
      repsByKg: result.repsByKg,
      heaviest: label.kind === "Weighted" ? result.heaviest : null,
      volume: label.kind === "Weighted" ? result.volume : null,
      bestMax: label.kind === "Weighted" ? result.bestMax : null,
    };
  });
  timeline.sort((a, b) => b.session - a.session);
  return { bests, timeline };
}
export const kg = (n: number, unit: Unit = "kg") =>
  displayWeight(n, unit).toLocaleString("en-US", { maximumFractionDigits: 3 }) +
  " " +
  unit;
export function description(e: Milestone, unit: Unit = "kg") {
  switch (e.metric) {
    case "heaviest":
      return "Heaviest · " + kg(e.value, unit);
    case "volume":
      return "Session volume · " + kg(e.value, unit);
    case "bestMax":
      return "Est. 1RM · " + kg(e.value, unit);
    case "reps":
      return (
        e.value +
        " reps" +
        (e.kind === "Bodyweight"
          ? ""
          : " at " +
            kg(e.kg!, unit) +
            (e.kind === "Assisted" ? " assistance" : ""))
      );
  }
}
