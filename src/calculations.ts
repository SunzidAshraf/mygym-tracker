// All three timestamps are milliseconds. A missing backup is null.
export function backupDue(
  created: number,
  lastBackup: number | null,
  now: number,
): boolean {
  return now - (lastBackup ?? created) >= 14 * 24 * 60 * 60 * 1000;
}

// Three input decimals plus eight decimals in the lb-to-kg conversion.
// Sum integers so repeating the same sets in a different order stays a tie.
const scale = 100_000_000_000;
const scaled = (kg: number) => BigInt(Math.round(kg * scale));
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
  return reps === 1
    ? kg
    : Number(scaled(kg) * BigInt(30 + reps)) / (30 * scale);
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
    volume = 0n;
  let bestMax: number | null = null;
  for (const set of sets) {
    if (!set.completed || set.warmup) continue;
    count++;
    if (set.kind === "cardio") continue;
    reps += set.reps;
    if (set.kind !== "weighted") continue;
    volume += scaled(set.kg) * BigInt(set.reps);
    const max = estimatedMax(set.kg, set.reps);
    if (max !== null && (bestMax === null || max > bestMax)) bestMax = max;
  }
  return { sets: count, reps, volume: Number(volume) / scale, bestMax };
}
