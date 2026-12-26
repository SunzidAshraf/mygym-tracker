import type { Journal, Exercise } from "./data";
import { newBlock, start, validEntry, type Session } from "./session";
export const sports = [
  "Running",
  "Marathon",
  "Half marathon",
  "Football",
  "Walking",
  "Cycling",
  "Hiking",
  "Trail running",
  "Swimming",
  "Rowing",
  "Basketball",
  "Badminton",
  "Cricket",
  "Tennis",
  "Volleyball",
  "Skating",
  "Yoga",
  "Dancing",
];
export type ActivityInput = {
  name: string;
  finish: string;
  minutes: string;
  distance: string;
  notes: string;
};

export function logActivity(
  data: Journal,
  input: ActivityInput,
  now = Date.now(),
) {
  const name = input.name.trim();
  if (!name || name.length > 80) throw Error("Enter an activity name.");
  const ended = new Date(input.finish).getTime();
  if (!Number.isFinite(ended) || ended > now)
    throw Error("Choose a finish time up to now.");
  const existing = data.exercises.find(
    (e) =>
      e.kind === "Cardio" &&
      !e.archived &&
      e.name.toLowerCase() === name.toLowerCase(),
  );
  const exercise: Exercise = existing ?? {
    id: crypto.randomUUID(),
    name,
    group: "Cardio",
    kind: "Cardio",
    archived: false,
    notes: "",
  };
  const block = newBlock(exercise, []);
  const entry = block.sets[0];
  entry.first = input.minutes.trim().replace(",", ".");
  entry.second = input.distance.trim().replace(",", ".");
  entry.completed = true;
  if (!validEntry(block, entry))
    throw Error(
      "Enter positive minutes and an optional distance in km. Use up to three decimals.",
    );
  block.notes = input.notes;
  const started = ended - Math.round(Number(entry.first) * 60000);
  if (started < 0) throw Error("Check the date and duration.");
  const session: Session = {
    ...start(data),
    outdoor: true,
    name: exercise.name,
    started,
    ended,
    blocks: [block],
  };
  return {
    ...data,
    exercises: existing ? data.exercises : [...data.exercises, exercise],
    history: [session, ...data.history],
  };
}

export function cardioTotals(sessions: Session[]) {
  let minutes = 0,
    km = 0,
    entries = 0,
    distances = 0;
  for (const s of sessions)
    for (const b of s.blocks) {
      if (b.kind !== "Cardio") continue;
      for (const x of b.sets) {
        if (!x.completed || x.type === "Warm-up") continue;
        entries++;
        minutes += Number(x.first.replace(",", "."));
        if (x.second !== "") {
          distances++;
          km += Number(x.second.replace(",", "."));
        }
      }
    }
  return {
    entries,
    distances,
    minutes: Number(minutes.toFixed(3)),
    km: Number(km.toFixed(3)),
  };
}
