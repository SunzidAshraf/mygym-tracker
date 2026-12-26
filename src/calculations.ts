// All three timestamps are milliseconds. A missing backup is null.
export function backupDue(
  created: number,
  lastBackup: number | null,
  now: number,
): boolean {
  return now - (lastBackup ?? created) >= 14 * 24 * 60 * 60 * 1000;
}

// Return null when the rep count is outside the supported range.
export function estimatedMax(kg: number, reps: number): number | null {
  if (
    !Number.isFinite(kg) ||
    kg <= 0 ||
    !Number.isInteger(reps) ||
    reps < 1 ||
    reps > 12
  )
    return null;
  // The input allows three decimals. Use grams so equal estimates stay equal.
  return reps === 1 ? kg : (Math.round(kg * 1000) * (30 + reps)) / 30000;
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
  let count = 0,
    reps = 0,
    grams = 0;
  let bestMax: number | null = null;
  for (const set of sets) {
    if (!set.completed || set.warmup) continue;
    count++;
    if (set.kind === "cardio") continue;
    reps += set.reps;
    if (set.kind !== "weighted") continue;
    grams += Math.round(set.kg * 1000) * set.reps;
    const max = estimatedMax(set.kg, set.reps);
    if (max !== null && (bestMax === null || max > bestMax)) bestMax = max;
  }
  return { sets: count, reps, volume: grams / 1000, bestMax };
}
