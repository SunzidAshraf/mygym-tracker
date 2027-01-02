import { equipment, type Journal, type Exercise } from "./data";
import { activity } from "./dashboard";
import { estimatedMax } from "./calculations";
import { loadKg, toKg } from "./units";

export const lifts = ["Squat", "Bench Press", "Deadlift"] as const;
export type Lift = (typeof lifts)[number];
export const tiers = [
  "Noob",
  "Beginner",
  "Intermediate",
  "Advanced",
  "Elite",
  "Freak",
];
const ratios = {
  Squat: [1.25, 1.75, 2.5, 3],
  "Bench Press": [1, 1.5, 2, 2.25],
  Deadlift: [1.5, 2.25, 3, 3.5],
};
export const cap = toKg(250, "lb");
export function thresholds(lift: Lift, bw: number) {
  const scaled = ratios[lift].map((x) => x * Math.min(cap, bw));
  // The introductory range can overlap the first ratio at low body weights.
  return [
    Math.min(toKg(lift === "Bench Press" ? 95 : 135, "lb"), scaled[0]),
    ...scaled,
  ];
}
export function grade(lift: Lift, max: number, bw: number) {
  const bounds = thresholds(lift, bw);
  const value = Number(max.toFixed(8));
  const index = bounds.filter((n, i) =>
    i === 4 ? value > Number(n.toFixed(8)) : value >= Number(n.toFixed(8)),
  ).length;
  const start = bounds[index - 1] ?? 0,
    next = bounds[index];
  return {
    index,
    level: tiers[index],
    next,
    progress: next
      ? Math.max(0, Math.min(1, (max - start) / (next - start)))
      : 1,
  };
}
export function estimates(kg: number, reps: number) {
  const epley = estimatedMax(kg, reps);
  return epley === null ? null : { epley, brzycki: (kg * 36) / (37 - reps) };
}
export function eligible(e: Pick<Exercise, "kind" | "name" | "equipment">) {
  return (
    e.kind === "Weighted" &&
    !/smith|dumbbell|machine|cable|kettlebell|band/i.test(
      e.name + " " + (e.equipment || equipment[e.name] || ""),
    )
  );
}
export function source(data: Journal, lift: Lift) {
  const id = data.liftMap?.[lift];
  return data.exercises.find(
    (e) => eligible(e) && (id === undefined ? e.name === lift : e.id === id),
  )?.id;
}
export function currentWeight(data: Journal, today: string) {
  const date = Object.keys(data.weights)
    .filter((d) => d <= today)
    .sort()
    .at(-1);
  return date ? data.weights[date] : 0;
}
export function strengthHistory(data: Journal, today: string) {
  const rows = activity(data.history, "All", today);
  return lifts.map((lift) => {
    const id = source(data, lift);
    const points: { day: string; max: number; reps: number; load: number }[] =
      [];
    let best: (typeof points)[number] | undefined;
    for (const { day, sets } of rows) {
      let result: typeof best;
      for (const { entry, block } of sets) {
        if (block.id !== id || block.kind !== "Weighted" || !eligible(block))
          continue;
        const load = loadKg(entry),
          reps = Number(entry.second),
          max = estimatedMax(load, reps);
        if (
          max &&
          (!result || max > result.max || (max === result.max && reps === 1))
        )
          result = { day, max, reps, load };
      }
      if (result) {
        points.push(result);
        if (
          !best ||
          result.max > best.max ||
          (result.max === best.max && result.reps === 1)
        )
          best = result;
      }
    }
    return { lift, best, points };
  });
}
