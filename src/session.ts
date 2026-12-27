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
export const target = z
  .strictObject({
    pattern: z
      .array(entry.pick({ first: true, second: true, type: true, unit: true }))
      .min(1)
      .optional(),
    sets: z.int().min(1).max(100),
    first: z.string().regex(/^(?:\d{1,6}(?:[.,]\d{1,3})?)?$/),
    second: z.string().regex(/^(?:\d{1,6}(?:[.,]\d{1,3})?)?$/),
    unit: z.enum(["kg", "lb"]),
    kind: z.enum(["Weighted", "Assisted", "Bodyweight", "Cardio"]),
  })
  .refine((t) =>
    t.kind === "Cardio"
      ? !t.first || Number(t.first.replace(",", ".")) > 0
      : (!t.second || (/^\d+$/.test(t.second) && +t.second > 0)) &&
        (t.kind !== "Bodyweight" || !t.first),
  );
export type Target = z.infer<typeof target>;
const block = z.strictObject({
  target: target.optional(),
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
function validRemoval(s: {
  blocks: Block[];
  ended: number | null;
  removed?:
    | { type: "set"; blockId: string; item: Entry }
    | { type: "exercise"; replacement?: string; item: Block };
}) {
  const r = s.removed;
  if (!r) return true;
  if (s.ended !== null) return false;
  if (r.type === "exercise") {
    const b = r.item;
    return (
      (!r.replacement || s.blocks.some((x) => x.id === r.replacement)) &&
      !s.blocks.some((x) => x.id === b.id) &&
      new Set(b.sets.map((x) => x.id)).size === b.sets.length &&
      b.sets.every((x) => !x.completed || validEntry(b, x))
    );
  }
  const b = s.blocks.find((x) => x.id === r.blockId);
  return (
    !!b &&
    !b.sets.some((x) => x.id === r.item.id) &&
    (!r.item.completed || validEntry(b, r.item))
  );
}
export const session = z
  .strictObject({
    id: z.uuid(),
    revision: z.uuid(),
    name: z.string().min(1).max(80),
    notes: z.string().max(3000).optional(),
    outdoor: z.literal(true).optional(),
    started: timestamp,
    ended: timestamp.nullable(),
    stopwatch: z
      .strictObject({ elapsed: timestamp, since: timestamp.nullable() })
      .optional(),
    timer: z.strictObject({
      deadline: timestamp.nullable(),
      exerciseSeconds: z.int().min(1).max(3600).optional(),
      left: z.int().min(0).max(3600000),
      seconds: z.int().min(1).max(3600).optional(),
    }),
    blocks: z.array(block),
    removed: z
      .discriminatedUnion("type", [
        z.strictObject({
          type: z.literal("set"),
          blockId: z.uuid(),
          index: z.int().nonnegative(),
          item: entry,
        }),
        z.strictObject({
          type: z.literal("exercise"),
          index: z.int().nonnegative(),
          item: block,
          previous: z.uuid().optional(),
          replacement: z.uuid().optional(),
          linkedNext: z.uuid().optional(),
        }),
      ])
      .optional(),
  })
  .refine(
    (s) =>
      validRemoval(s) &&
      (s.ended === null || s.stopwatch?.since == null) &&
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
// Older sessions ran continuously. Keep the original calendar timestamps even after a reset.
export function workoutMs(s: Session, now: number) {
  const { elapsed, since } = s.stopwatch ?? { elapsed: 0, since: s.started };
  return elapsed + (since === null ? 0 : Math.max(0, (s.ended ?? now) - since));
}
export function changeClock(
  s: Session,
  action: "pause" | "start" | "reset",
  now: number,
) {
  return {
    elapsed: action === "reset" ? 0 : workoutMs(s, now),
    since: action === "start" ? now : null,
  };
}
export function timeLabel(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return (
    (minutes >= 60
      ? Math.floor(minutes / 60) + ":" + pad(minutes % 60)
      : minutes) +
    ":" +
    pad(seconds % 60)
  );
}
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
export function newSet(
  last?: Pick<Entry, "first" | "second" | "type" | "unit">,
): Entry {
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
    if (!e) continue;
    const block = newBlock(e, j.history);
    const plan = r?.targets?.[id];
    if (plan && plan.kind === e.kind) {
      block.target = { ...plan };
      const work = block.sets.filter((x) => x.type === "Work");
      block.sets =
        plan.pattern?.map(newSet) ??
        Array.from({ length: plan.sets }, (_, i) => {
          const row = newSet(work[i] ?? work.at(-1));
          if (plan.first) {
            row.first = plan.first;
            if (e.kind !== "Cardio") row.unit = plan.unit;
          }
          if (plan.second) row.second = plan.second;
          return row;
        });
    }
    blocks.push(block);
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
// Repeating and templating share the same exercise and set snapshot.
export function repeatWorkout(j: Journal, original: Session): Session {
  const fresh = start(j);
  fresh.name = original.name;
  fresh.blocks = original.blocks.map((b) => {
    const ex = j.exercises.find(
      (e) => e.id === b.id && e.kind === b.kind && !e.archived,
    );
    if (!ex)
      throw Error(
        "Restore " + b.name + " and its original type in Library first.",
      );
    return {
      ...newBlock(ex, []),
      linked: b.linked,
      sets: b.sets.length ? b.sets.map(newSet) : [newSet()],
    };
  });
  return fresh;
}
export function makeTemplate(
  j: Journal,
  original: Session,
  name: string,
): Routine {
  const { blocks } = repeatWorkout(j, original);
  if (!blocks.length || !name.trim())
    throw Error("Choose a name and a workout with exercises.");
  if (name.trim().length > 80)
    throw Error("Use up to 80 characters for the routine name.");
  const targets: Record<string, Target> = {};
  for (const b of blocks) {
    if (b.sets.length > 100)
      throw Error("Routines support up to 100 sets per exercise.");
    targets[b.id] = {
      kind: b.kind,
      sets: b.sets.length,
      first: "",
      second: "",
      unit: j.unit,
      pattern: b.sets.map(({ completed, id, ...fields }) => fields),
    };
  }
  return {
    id: crypto.randomUUID(),
    name: name.trim(),
    items: blocks.map((b) => b.id),
    targets,
    archived: false,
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
      "Workout seconds",
      "Workout notes",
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
          Math.floor(workoutMs(s, s.ended!) / 1000),
          s.notes ?? "",
        ]),
      );
  return rows.map((row) => row.map(quote).join(",")).join("\r\n");
}
