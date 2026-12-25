// Session = workout start timestamp. Input is oldest first.
export type Lift = {
  session: number;
  exercise: string;
  kg: number;
  reps: number;
  completed: boolean;
  warmup: boolean;
};
type RecordEvent = {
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
  throw new Error("TODO: records");
}
type ScheduledDay = "completed" | "missed" | "rest" | "today" | "upcoming";
export function streak(days: readonly ScheduledDay[]): number {
  throw new Error("TODO: streak");
}
