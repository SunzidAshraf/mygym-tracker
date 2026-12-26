import { loadText, type Unit } from "./units";
import { z } from "zod";
import type { Exercise, Journal, Routine } from "./data";

const decimal = z.string().regex(/^\d{0,6}([.,]\d{0,3})?$/);
const entry = z.strictObject({
  id: z.uuid(),
  first: decimal,
  unit: z.enum(["lb", "kg"]).optional(),
  second: decimal,
  completed: z.boolean(),
  type: z.enum(["Work", "Warm-up", "Drop"]),
});
export type Entry = z.infer<typeof entry>;
const block = z.strictObject({
  id: z.uuid(),
  name: z.string().trim().min(1).max(80),
  group: z.string().trim().min(1).max(80),
  kind: z.enum(["Weighted", "Bodyweight", "Cardio", "Assisted"]),
  notes: z.string().max(3000),
  linked: z.boolean(),
  sets: z.array(entry),
});
export type Block = z.infer<typeof block>;
// Match the four-digit calendar dates used by the schedule and date inputs.
const timestamp = z
  .int()
  .min(0)
  .max(Date.UTC(9999, 11, 31, 23, 59, 59, 999));
export const session = z
  .strictObject({
    id: z.uuid(),
    revision: z.uuid(),
    name: z.string().min(1).max(80),
    outdoor: z.literal(true).optional(),
    started: timestamp,
    ended: timestamp.nullable(),
    timer: z.strictObject({
      deadline: timestamp.nullable(),
      left: z.int().min(0).max(3600000),
      seconds: z.int().min(1).max(3600).optional(),
    }),
    blocks: z.array(block),
  })
  .refine(
    (s) =>
      (!s.outdoor ||
        (s.ended !== null &&
          s.blocks.length === 1 &&
          s.blocks[0].kind === "Cardio" &&
          s.blocks[0].sets.length === 1 &&
          s.blocks[0].sets.some((x) => x.completed && x.type !== "Warm-up"))) &&
      (s.ended === null || s.ended >= s.started) &&
      !s.blocks[0]?.linked &&
      new Set(s.blocks.map((b) => b.id)).size === s.blocks.length &&
      s.blocks.every(
        (b) =>
          new Set(b.sets.map((x) => x.id)).size === b.sets.length &&
          b.sets.every((x) => !x.completed || validEntry(b, x)),
      ),
  );
export type Session = z.infer<typeof session>;
export const resetTimer = { deadline: null, left: 90000 };
export function validEntry(b: Block, x: Entry) {
  const number = (v: string) =>
    /^\d+([.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : NaN;
  if (b.kind === "Cardio")
    return number(x.first) > 0 && (x.second === "" || number(x.second) >= 0);
  return (
    /^\d+$/.test(x.second) &&
    Number(x.second) > 0 &&
    (b.kind === "Bodyweight" ? x.first === "" : number(x.first) >= 0)
  );
}
export function lastSets(
  history: Session[],
  exercise: Pick<Block, "id" | "kind">,
) {
  let newest = -1;
  let previous: Entry[] = [];
  for (const s of history) {
    if (s.ended === null || s.started <= newest) continue;
    const match = s.blocks.find(
      (b) => b.id === exercise.id && b.kind === exercise.kind,
    );
    const logged = match?.sets.filter((x) => x.completed);
    if (logged?.length) {
      newest = s.started;
      previous = logged;
    }
  }
  return previous;
}
export function newSet(last?: Entry): Entry {
  return {
    ...(last?.unit ? { unit: last.unit } : {}),
    first: last?.first ?? "",
    second: last?.second ?? "",
    type: last?.type ?? "Work",
    completed: false,
    id: crypto.randomUUID(),
  };
}
export function newBlock(e: Exercise, history: Session[]): Block {
  const previous = lastSets(history, e);
  return {
    id: e.id,
    group: e.group,
    name: e.name,
    kind: e.kind,
    notes: "",
    linked: false,
    sets: previous.length ? previous.map(newSet) : [newSet()],
  };
}
export function start(j: Journal, r?: Routine): Session {
  const blocks: Block[] = [];
  for (const id of r?.items ?? []) {
    const e = j.exercises.find((x) => x.id === id && !x.archived);
    if (e) blocks.push(newBlock(e, j.history));
  }
  return {
    id: crypto.randomUUID(),
    revision: crypto.randomUUID(),
    name: r?.name ?? "Quick workout",
    started: Date.now(),
    ended: null,
    timer: {
      deadline: null,
      left: j.restSeconds * 1000,
      seconds: j.restSeconds,
    },
    blocks,
  };
}
export function describe(b: Block, x: Entry, unit: Unit = "kg") {
  if (b.kind === "Cardio")
    return x.first + " min" + (x.second ? " · " + x.second + " km" : "");
  if (b.kind === "Bodyweight") return x.second + " reps";
  return (
    loadText(x, unit) +
    " " +
    unit +
    " " +
    (b.kind === "Assisted" ? "assist " : "") +
    "× " +
    x.second
  );
}
export function csv(history: Session[], unit: Unit = "kg") {
  function quote(v: unknown) {
    const str = String(v);
    return (
      '"' +
      (/^[\s]*[=+@-]/.test(str) ? "'" : "") +
      str.replaceAll('"', '""') +
      '"'
    );
  }
  const rows: unknown[][] = [
    [
      "Session ID",
      "Started UTC",
      "Ended UTC",
      "Workout",
      "Exercise",
      "Group",
      "Kind",
      "Superset with previous",
      "Set",
      "Type",
      "Completed",
      unit,
      "Assistance " + unit,
      "Reps",
      "Minutes",
      "km",
      "Notes",
    ],
  ];
  for (const s of history)
    for (const b of s.blocks)
      b.sets.forEach((x, i) =>
        rows.push([
          s.id,
          new Date(s.started).toISOString(),
          new Date(s.ended!).toISOString(),
          s.name,
          b.name,
          b.group,
          b.kind,
          b.linked,
          i + 1,
          x.type,
          x.completed,
          b.kind === "Weighted" ? loadText(x, unit) : "",
          b.kind === "Assisted" ? loadText(x, unit) : "",
          b.kind !== "Cardio" ? x.second : "",
          b.kind === "Cardio" ? x.first : "",
          b.kind === "Cardio" ? x.second : "",
          b.notes,
        ]),
      );
  return rows.map((row) => row.map(quote).join(",")).join("\r\n");
}
