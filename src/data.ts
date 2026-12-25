import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { session, type Session } from "./session";
import { calendar } from "./calendar";
import { seedDemo } from "./dashboard";

export type Mode = "personal" | "demo";
export const kinds = ["Weighted", "Bodyweight", "Cardio", "Assisted"] as const;
const name = z.string().trim().min(1).max(80);
const id = z.uuid();
const common = { id, name, archived: z.boolean() };
const exercise = z.strictObject({
  ...common,
  group: name,
  notes: z.string().max(3000),
  kind: z.enum(kinds),
});
const routine = z.strictObject({ ...common, items: z.array(id) });
export type Exercise = z.infer<typeof exercise>;
export type Routine = z.infer<typeof routine>;
const schema = z
  .strictObject({
    app: z.literal("MyGym Tracker"),
    version: z.literal(4),
    weights: z.record(z.iso.date(), z.number().positive().finite()),
    calendar,
    active: session.nullable(),
    history: z.array(session),
    mode: z.enum(["personal", "demo"]),
    lastBackup: z.iso.datetime().nullable(),
    created: z.iso.datetime(),
    exercises: z.array(exercise),
    routines: z.array(routine),
  })
  .superRefine((data, ctx) => {
    const ids = new Set(data.exercises.map((e) => e.id));
    const plans = [
      ...data.calendar.rules.map((r) => r.plan),
      ...Object.values(data.calendar.overrides),
    ];
    if (plans.some((p) => p && !data.routines.some((r) => r.id === p.id)))
      ctx.addIssue({ code: "custom", message: "Unknown scheduled routine" });
    const sessions = data.active
      ? [data.active, ...data.history]
      : data.history;
    if (
      data.active?.ended != null ||
      data.history.some((s) => s.ended === null) ||
      new Set(sessions.map((s) => s.id)).size !== sessions.length ||
      sessions.some((s) => s.blocks.some((b) => !ids.has(b.id)))
    )
      ctx.addIssue({ code: "custom", message: "Invalid sessions" });
    const broken = data.routines.some(
      (r) =>
        new Set(r.items).size !== r.items.length ||
        r.items.some((i) => !ids.has(i)),
    );
    const all = [...data.routines, ...data.exercises];
    if (broken || new Set(all.map((x) => x.id)).size !== all.length)
      ctx.addIssue({
        code: "custom",
        message: "Duplicate or missing library reference",
      });
  });
export type Journal = z.infer<typeof schema>;

export function starter(mode: Mode): Journal {
  const exercises: Exercise[] = [];
  const routines: Routine[] = [];
  function add(
    group: string,
    list: string[],
    kind: Exercise["kind"] = "Weighted",
  ) {
    for (const name of list)
      exercises.push({
        name,
        group,
        kind,
        notes: "",
        id: crypto.randomUUID(),
        archived: false,
      });
  }
  add("Back", ["Lat Pulldown", "Barbell Row", "Seated Cable Row", "Deadlift"]);
  add("Biceps", ["Dumbbell Curl", "Hammer Curl"]);
  add("Chest", ["Bench Press", "Incline Dumbbell Press", "Cable Fly"]);
  add("Triceps", ["Triceps Pushdown", "Overhead Extension"]);
  add("Legs", [
    "Squat",
    "Leg Press",
    "Romanian Deadlift",
    "Leg Curl",
    "Calf Raise",
  ]);
  add("Shoulders", ["Overhead Press", "Lateral Raise", "Reverse Fly"]);
  add("Back", ["Pull-up"], "Bodyweight");
  add("Back", ["Assisted Pull-up"], "Assisted");
  add("Chest", ["Push-up"], "Bodyweight");
  add("Core", ["Crunch", "Leg Raise"], "Bodyweight");
  add("Cardio", ["Running", "Cycling", "Rowing"], "Cardio");
  function plan(name: string, indices: number[]) {
    routines.push({
      name,
      id: crypto.randomUUID(),
      items: indices.map((i) => exercises[i].id),
      archived: false,
    });
  }
  plan("Back & Biceps", [0, 1, 4, 5]);
  plan("Chest & Triceps", [6, 7, 9, 10]);
  plan("Legs", [11, 12, 13, 14, 15]);
  plan("Shoulders", [16, 17, 18]);
  if (mode === "demo") plan("Demo · Full Body", [11, 6, 1, 16, 23]);
  const journal: Journal = {
    app: "MyGym Tracker",
    version: 4,
    weights: {},
    calendar: { rules: [], overrides: {} },
    active: null,
    history: [],
    created: new Date().toISOString(),
    lastBackup: null,
    mode,
    exercises,
    routines,
  };
  if (mode === "demo") seedDemo(journal);
  return journal;
}

export function validate(input: unknown, mode: Mode) {
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 1 &&
    !("active" in input) &&
    !("history" in input)
  )
    input = { ...input, version: 2, active: null, history: [] };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 2 &&
    !("calendar" in input)
  )
    input = { ...input, version: 3, calendar: { rules: [], overrides: {} } };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 3 &&
    !("weights" in input)
  )
    input = { ...input, version: 4, weights: {} };
  const result = schema.safeParse(input);
  if (!result.success) throw Error("Invalid or unsupported MyGym backup.");
  if (result.data.mode !== mode)
    throw Error("This backup belongs to a different mode.");
  return result.data;
}

export class Store {
  private db: Dexie;
  private library: Table<Omit<Journal, "active">, string>;
  private drafts: Table<Session, string>;
  constructor(readonly mode: Mode) {
    this.db = new Dexie("mygym-" + mode, {
      chromeTransactionDurability: "strict",
    });
    this.db.version(1).stores({ library: "" });
    this.db
      .version(2)
      .stores({ drafts: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 2, history: [] });
      });
    this.db
      .version(3)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx.table("library").update("journal", {
          version: 3,
          calendar: { rules: [], overrides: {} },
        });
      });
    this.db
      .version(4)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 4, weights: {} });
      });
    this.drafts = this.db.table("drafts");
    this.library = this.db.table("library");
    this.db.on("populate", () => {
      const { active, ...base } = starter(mode);
      return this.library.add(base, "journal");
    });
  }
  async read() {
    return this.db.transaction("r", this.library, this.drafts, async () => {
      const base = await this.library.get("journal");
      return validate(
        { ...base, active: (await this.drafts.get("current")) ?? null },
        this.mode,
      );
    });
  }
  async save(previous: Journal, next: unknown) {
    const valid = validate(next, this.mode);
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      if (JSON.stringify(await this.read()) !== JSON.stringify(previous))
        throw Error(
          "Data changed in another window. Reopen this screen and try again.",
        );
      const { active, ...base } = valid;
      await this.library.put(base, "journal");
      if (active) await this.drafts.put(active, "current");
      else await this.drafts.delete("current");
    });
  }
  async writeDraft(expected: string, next: Session) {
    const valid = session.parse(next);
    await this.db.transaction("rw", this.drafts, async () => {
      const current = await this.drafts.get("current");
      if (
        current?.revision !== expected ||
        current.id !== valid.id ||
        valid.ended !== null
      )
        throw Error(
          "Workout changed in another tab. Reload to see the saved version.",
        );
      await this.drafts.put(valid, "current");
    });
  }
  private get cacheKey() {
    return "mygym-pending-" + this.mode;
  }
  // Keep a small synchronous copy until IndexedDB acknowledges the latest edit.
  cache(next: Session, revisions: string[]) {
    localStorage.setItem(this.cacheKey, JSON.stringify({ next, revisions }));
  }
  clearCache(revision: string) {
    const pending = localStorage.getItem(this.cacheKey);
    if (pending && JSON.parse(pending).next.revision === revision)
      localStorage.removeItem(this.cacheKey);
  }
  async recover() {
    const raw = localStorage.getItem(this.cacheKey);
    if (!raw) return;
    const { next, revisions } = z
      .object({ next: session, revisions: z.array(id) })
      .parse(JSON.parse(raw));
    const j = await this.read();
    if (j.active?.id === next.id && revisions.includes(j.active.revision))
      await this.writeDraft(j.active.revision, next);
    this.clearCache(next.revision);
  }
  backup(current: Journal) {
    return validate(
      { ...current, lastBackup: new Date().toISOString() },
      this.mode,
    );
  }
  close() {
    this.db.close();
  }
}
