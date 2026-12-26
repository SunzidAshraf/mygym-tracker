import { summarize } from "./calculations";
// Session is a chronological number shared by the sets of one workout.
export type Lift = {
  session: number;
  exercise: string;
  kg: number;
  reps: number;
  completed: boolean;
  warmup: boolean;
};
export type RecordEvent = {
  session: number;
  metric: "heaviest" | "reps" | "bestMax" | "volume";
  value: number;
  kg?: number;
};
type PersonalRecords = {
  heaviest: number | null;
  bestMax: number | null;
  volume: number | null;
  repsByKg: Record<number, number>;
  events: RecordEvent[];
};
export function records(
  sets: readonly Lift[],
  exercise: string,
): PersonalRecords {
  const best: PersonalRecords = {
    heaviest: null,
    bestMax: null,
    volume: null,
    repsByKg: {},
    events: [],
  };
  const sessions = new Map<number, Lift[]>();
  for (const lift of sets) {
    if (lift.exercise !== exercise || !lift.completed || lift.warmup) continue;
    if (!sessions.has(lift.session)) sessions.set(lift.session, []);
    sessions.get(lift.session)!.push(lift);
  }
  for (const [session, group] of [...sessions].sort(([a], [b]) => a - b)) {
    // Compare the whole session against previous sessions, never against itself.
    const summary = summarize(
      group.map((x) => ({ ...x, kind: "weighted" as const })),
    );
    function improve(
      metric: "heaviest" | "bestMax" | "volume",
      value: number | null,
    ) {
      const prior = best[metric];
      if (value === null || (prior !== null && value <= prior)) return;
      if (prior !== null) best.events.push({ session, metric, value });
      best[metric] = value;
    }
    const reps = new Map<number, number>();
    let maxWeight = 0;
    for (const x of group) {
      maxWeight = Math.max(maxWeight, x.kg);
      reps.set(x.kg, Math.max(reps.get(x.kg) ?? 0, x.reps));
    }
    improve("heaviest", maxWeight);
    for (const [kg, value] of reps) {
      const prior = best.repsByKg[kg];
      if (prior !== undefined && value > prior)
        best.events.push({ session, metric: "reps", value, kg });
      best.repsByKg[kg] = Math.max(prior ?? 0, value);
    }
    improve("bestMax", summary.bestMax);
    improve("volume", summary.volume);
  }
  return best;
}
type ScheduledDay = "completed" | "missed" | "rest" | "today" | "upcoming";
export function streak(days: readonly ScheduledDay[]): number {
  let count = 0;
  for (const day of days) {
    if (day === "missed") count = 0;
    else if (day === "completed") count++;
  }
  return count;
}
