// All three timestamps are milliseconds. A missing backup is null.
export function backupDue(
  created: number,
  lastBackup: number | null,
  now: number,
): boolean {
  throw new Error("TODO: backupDue");
}

// Return null when the rep count is outside the supported range.
export function estimatedMax(kg: number, reps: number): number | null {
  throw new Error("TODO: estimatedMax");
}

export type GymSet = { completed: boolean; warmup: boolean } & (
  | { kind: "weighted"; kg: number; reps: number }
  | { kind: "bodyweight"; reps: number }
  | { kind: "cardio"; seconds: number; km: number }
);

type Summary = {
  sets: number;
  reps: number;
  volume: number;
  bestMax: number | null;
};

export function summarize(sets: readonly GymSet[]): Summary {
  throw new Error("TODO: summarize");
}
