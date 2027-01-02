import {
  homeOrder,
  journalOrder,
  features,
  permanentChoices,
  type Feature,
} from "./extras";
import Dexie, { type Table } from "dexie";
import { z } from "zod";
import {
  target,
  session,
  resetTimer,
  changeClock,
  type Session,
} from "./session";
import { calendar } from "./calendar";
import { seedDemo } from "./dashboard";
import type { Copies } from "./copies";

export type Mode = "personal" | "demo";
export const weightSteps = [0.25, 0.5, 1, 1.25, 2, 2.5, 5, 10];
const defaultStep = 2.5;
export const kinds = ["Weighted", "Bodyweight", "Cardio", "Assisted"] as const;
const name = z.string().trim().min(1).max(80);
const id = z.uuid();
const common = { id, name, archived: z.boolean() };
const exercise = z.strictObject({
  ...common,
  group: name,
  equipment: z.string().trim().max(80).optional(),
  favorite: z.boolean().optional(),
  rest: z.int().min(1).max(3600).optional(),
  notes: z.string().max(3000),
  kind: z.enum(kinds),
});
const routine = z.strictObject({
  ...common,
  items: z.array(id),
  targets: z.record(id, target).optional(),
});
const preferences = {
  autoRest: true,
  sound: false,
  vibrate: false,
  awake: false,
};
export type WorkoutOptions = typeof preferences;
export type Exercise = z.infer<typeof exercise>;
export type Routine = z.infer<typeof routine>;
const defaults = {
  unit: "kg" as const,
  restSeconds: 90,
  waterGoal: null,
  height: null,
  meals: {},
  water: {},
};
const legacyHidden = z.partialRecord(z.enum(features), z.iso.date().nullable());
const schema = z
  .strictObject({
    app: z
      .enum(["MyGym Tracker", "Outlift"])
      .transform(() => "Outlift" as const),
    version: z.literal(11),
    trash: z.array(session),
    layout: z
      .array(z.enum(homeOrder))
      .length(homeOrder.length)
      .refine((a) => new Set(a).size === a.length)
      .optional(),
    journalOrder: z
      .array(z.enum(journalOrder))
      .length(journalOrder.length)
      .refine((a) => new Set(a).size === a.length)
      .optional(),
    donations: z
      .array(z.iso.date())
      .refine((d) => new Set(d).size === d.length),
    walks: z
      .record(
        z.string().regex(/^walk-\d+$/),
        z.strictObject({
          start: z.int().positive().max(8640000000000000),
          seconds: z.int().positive(),
          steps: z.int().nonnegative(),
          gpsSteps: z.int().nonnegative(),
          metres: z.int().nonnegative(),
        }),
      )
      .optional(),
    stepGoal: z.int().min(1).max(999999).optional(),
    stepLength: z.int().min(10).max(200).optional(),
    stepDays: z
      .record(
        z.iso.date(),
        z.strictObject({
          steps: z.int().nonnegative(),
          metres: z.int().nonnegative(),
        }),
      )
      .optional(),
    strengthWidget: z.boolean().optional(),
    liftMap: z
      .strictObject({
        Squat: id.nullable().optional(),
        "Bench Press": id.nullable().optional(),
        Deadlift: id.nullable().optional(),
      })
      .optional(),
    hidden: z.partialRecord(z.enum(features), z.literal(true)),
    options: z.strictObject({
      autoRest: z.boolean(),
      sound: z.boolean(),
      vibrate: z.boolean(),
      awake: z.boolean(),
    }),
    unit: z.enum(["kg", "lb"]),
    restSeconds: z.int().min(1).max(3600),
    waterGoal: z.int().positive().nullable(),
    height: z.number().positive().max(300).nullable(),
    meals: z.record(
      z.iso.date(),
      z.array(z.strictObject({ name, calories: z.int().nonnegative() })),
    ),
    water: z.record(z.iso.date(), z.array(z.int().positive())),
    weightStep: z.number().refine((n) => weightSteps.includes(n)),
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
    const mapped = Object.values(data.liftMap ?? {}).filter(
      (id) => id !== null,
    );
    if (
      mapped.some((id) => !ids.has(id)) ||
      new Set(mapped).size !== mapped.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Invalid strength exercise mapping",
      });
    const plans = [
      ...data.calendar.rules.map((r) => r.plan),
      ...Object.values(data.calendar.overrides),
    ];
    if (plans.some((p) => p && !data.routines.some((r) => r.id === p.id)))
      ctx.addIssue({ code: "custom", message: "Unknown scheduled routine" });
    const finished = [...data.history, ...data.trash];
    const sessions = data.active ? [data.active, ...finished] : finished;
    if (
      data.active?.ended != null ||
      (data.active?.removed?.type === "exercise" &&
        !ids.has(data.active.removed.item.id)) ||
      finished.some((s) => s.ended === null) ||
      new Set(sessions.map((s) => s.id)).size !== sessions.length ||
      sessions.some((s) => s.blocks.some((b) => !ids.has(b.id)))
    )
      ctx.addIssue({ code: "custom", message: "Invalid sessions" });
    const broken = data.routines.some(
      (r) =>
        Object.keys(r.targets ?? {}).some((key) => !r.items.includes(key)) ||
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

export const equipment: Record<string, string> = {
  "Lat Pulldown": "Cable",
  "Barbell Row": "Barbell",
  "Seated Cable Row": "Cable",
  Deadlift: "Barbell",
  "Dumbbell Curl": "Dumbbells",
  "Hammer Curl": "Dumbbells",
  "Bench Press": "Barbell",
  "Incline Dumbbell Press": "Dumbbells",
  "Cable Fly": "Cable",
  "Triceps Pushdown": "Cable",
  "Overhead Extension": "Dumbbell",
  Squat: "Barbell",
  "Leg Press": "Machine",
  "Romanian Deadlift": "Barbell",
  "Leg Curl": "Machine",
  "Calf Raise": "Machine",
  "Overhead Press": "Barbell",
  "Lateral Raise": "Dumbbells",
  "Reverse Fly": "Dumbbells",
  "Pull-up": "Pull-up bar",
  "Assisted Pull-up": "Machine",
  "Push-up": "Bodyweight",
  Crunch: "Bodyweight",
  "Leg Raise": "Bodyweight",
  Cycling: "Bike",
  Rowing: "Rower",
};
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
    app: "Outlift",
    version: 11,
    trash: [],
    donations: [],
    hidden: {},
    options: { ...preferences },
    ...structuredClone(defaults),
    weightStep: defaultStep,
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
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 4 &&
    !("weightStep" in input)
  )
    input = { ...input, version: 5, weightStep: defaultStep };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 5
  )
    input = { ...structuredClone(defaults), ...input, version: 6 };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 6
  )
    input = { options: { ...preferences }, ...input, version: 7 };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 7
  )
    input = { ...input, version: 8 };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 8
  )
    input = { ...input, donations: [], hidden: {}, version: 9 };
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 9 &&
    "hidden" in input
  ) {
    const old = legacyHidden.safeParse(input.hidden);
    if (old.success)
      input = { ...input, version: 10, hidden: permanentChoices(old.data) };
  }
  if (
    input &&
    typeof input === "object" &&
    "version" in input &&
    input.version === 10
  )
    input = { trash: [], ...input, version: 11 };
  const result = schema.safeParse(input);
  if (!result.success) throw Error("Invalid or unsupported Outlift backup.");
  if (result.data.mode !== mode)
    throw Error("This backup belongs to a different mode.");
  return result.data;
}

export class Store {
  private protectedRaw?: string;
  private db: Dexie;
  private library: Table<Omit<Journal, "active">, string>;
  private drafts: Table<Session, string>;
  constructor(
    readonly mode: Mode,
    private copies?: Copies,
  ) {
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
    this.db
      .version(5)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 5, weightStep: defaultStep });
      });
    this.db
      .version(6)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 6, ...defaults });
      });
    this.db
      .version(7)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 7, options: preferences });
      });
    this.db
      .version(8)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx.table("library").update("journal", { version: 8 });
      });
    this.db
      .version(9)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx
          .table("library")
          .update("journal", { version: 9, donations: [], hidden: {} });
      });
    this.db
      .version(10)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        const library = tx.table("library");
        const journal = await library.get("journal");
        if (journal)
          await library.update("journal", {
            version: 10,
            hidden: permanentChoices(legacyHidden.parse(journal.hidden)),
          });
      });
    this.db
      .version(11)
      .stores({ library: "" })
      .upgrade(async (tx) => {
        await tx.table("library").update("journal", { version: 11, trash: [] });
      });
    this.drafts = this.db.table("drafts");
    this.library = this.db.table("library");
    this.db.on("populate", () => {
      const { active, ...base } = starter(mode);
      return this.library.add(base, "journal");
    });
  }
  // Every save raises one number, so a restart can tell when the database lost something.
  private async count() {
    const n = (await this.savedNumber()) + 1;
    await (this.drafts as Table).put({ n }, "saves");
  }
  private async savedNumber(): Promise<number> {
    return (await (this.drafts as Table).get("saves"))?.n ?? 0;
  }
  private libraryChanged = false;
  private copyWanted = false;
  private copying?: Promise<void>;
  // Runs after a save. Edits made while a copy is being written share the next one.
  private copy(library = true) {
    if (!this.copies) return;
    this.libraryChanged ||= library;
    this.copyWanted = true;
    this.copying ??= this.writeCopies()
      .catch(() => {})
      .finally(() => {
        this.copying = undefined;
        // A newer edit may have arrived while the last write was failing.
        if (this.copyWanted) this.copy(false);
      });
  }
  private async writeCopies() {
    let retried = false;
    while (this.copyWanted) {
      this.copyWanted = false;
      const library = this.libraryChanged;
      this.libraryChanged = false;
      try {
        const now = await this.db.transaction(
          "r",
          this.library,
          this.drafts,
          async () => ({
            number: await this.savedNumber(),
            base: library ? await this.library.get("journal") : undefined,
            draft: (await this.drafts.get("current")) ?? null,
          }),
        );
        if (now.base)
          await this.copies!.write(this.mode + "-journal", {
            number: now.number,
            text: JSON.stringify(now.base),
          });
        await this.copies!.write(this.mode + "-workout", {
          number: now.number,
          text: JSON.stringify(now.draft),
        });
        retried = false;
      } catch {
        this.libraryChanged ||= library;
        // Retry a temporary file lock once, reading the latest database state.
        // Persistent storage failures must never start an endless retry loop.
        if (retried) return;
        retried = true;
        this.copyWanted = true;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    }
  }
  // Wait for the second copy to catch up. Used by tests.
  async copied() {
    while (this.copying) await this.copying;
  }
  // Run once at every start, before showing the journal. Returns true if saves were brought back.
  async repair() {
    if (!this.copies) return false;
    let restored = false;
    try {
      const [library, workout] = await Promise.all([
        this.copies.read(this.mode + "-journal"),
        this.copies.read(this.mode + "-workout"),
      ]);
      await this.db.transaction("rw", this.library, this.drafts, async () => {
        const number = await this.savedNumber();
        const base = await this.library.get("journal");
        const draft = (await this.drafts.get("current")) ?? null;
        const newest = Math.max(library?.number ?? 0, workout?.number ?? 0);
        if (newest <= number) {
          // First run, or an older version of the app saved something since.
          if (
            library?.text !== JSON.stringify(base) ||
            workout?.text !== JSON.stringify(draft)
          )
            await this.count();
          return;
        }
        const journal =
          library && library.number > number ? JSON.parse(library.text) : base;
        let active =
          workout && workout.number > number ? JSON.parse(workout.text) : draft;
        // The library is copied first, so the open workout may already be finished in it.
        if (
          active &&
          [...journal.history, ...(journal.trash ?? [])].some(
            (s: Session) => s.id === active.id,
          )
        )
          active = null;
        const { active: current, ...next } = validate(
          { ...journal, active },
          this.mode,
        );
        // Keep anything logged in a different journal in the meantime.
        if (
          base &&
          base.created !== next.created &&
          (base.history.length || draft)
        ) {
          await this.library.put(base, "beforeRestore");
          if (draft) await this.drafts.put(draft, "beforeRestore");
          else await this.drafts.delete("beforeRestore");
        }
        await this.library.put(next, "journal");
        if (current) await this.drafts.put(current, "current");
        else await this.drafts.delete("current");
        await (this.drafts as Table).put({ n: newest + 1 }, "saves");
        restored = true;
      });
    } catch {
      // The database is still the main copy. An unreadable second copy must never block it.
      return false;
    }
    this.copy();
    return restored;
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
  // Separate subscriptions keep keystrokes from reloading the full history.
  async readLibrary() {
    const base = await this.library.get("journal");
    return validate({ ...base, active: null }, this.mode);
  }
  async readDraft() {
    const draft = await this.drafts.get("current");
    return draft ? session.parse(draft) : null;
  }
  async beginWorkout(next: Session) {
    const draft = session.parse(next);
    if (draft.ended !== null) throw Error("Expected an unfinished session.");
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      const base = await this.library.get("journal");
      if (
        !base ||
        [...base.history, ...base.trash].some((s) => s.id === draft.id) ||
        draft.blocks.some(
          (b) =>
            !base.exercises.some(
              (e) => e.id === b.id && !e.archived && e.kind === b.kind,
            ),
        )
      )
        throw Error("The library changed. Reopen Workout and try again.");
      // add fails if another tab has already started a workout.
      await this.drafts.add(draft, "current");
      await this.count();
    });
    this.copy(false);
  }
  async endWorkout(revision: string, discard: boolean) {
    const result = await this.db.transaction(
      "rw",
      this.library,
      this.drafts,
      async () => {
        const current = await this.readDraft();
        if (!current || current.revision !== revision)
          throw Error(
            "Workout changed in another tab. Reload before continuing.",
          );
        let done: Session | null = null;
        if (!discard) {
          const ended = Date.now();
          done = session.parse({
            ...current,
            removed: undefined,
            ended,
            stopwatch: changeClock(current, "pause", ended),
            timer: resetTimer,
          });
          // Append to the latest library in the same transaction as draft removal.
          const base = await this.library.get("journal");
          if (
            !base ||
            base.history.some((s) => s.id === current.id) ||
            current.blocks.some(
              (b) => !base.exercises.some((e) => e.id === b.id),
            )
          )
            throw Error(
              "The journal changed. Export a recovery copy before continuing.",
            );
          base.history.unshift(done);
          await this.library.put(base, "journal");
        }
        await this.drafts.delete("current");
        await this.count();
        return done;
      },
    );
    this.copy();
    return result;
  }
  async setVisible(key: Feature, show: boolean) {
    // Merge each tap with the latest preferences, without touching the active workout.
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      const journal = await this.library.get("journal");
      if (!journal) throw Error("Journal unavailable");
      const hidden = { ...journal.hidden };
      if (show) delete hidden[key];
      else hidden[key] = true;
      await this.library.update(
        "journal",
        key === "strengthWidget" ? { strengthWidget: show } : { hidden },
      );
      await this.count();
    });
    this.copy();
  }
  async setOption(key: keyof WorkoutOptions, value: boolean) {
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      const base = await this.library.get("journal");
      if (!base) throw Error("Journal unavailable");
      await this.library.update("journal", {
        options: { ...base.options, [key]: value },
      });
      await this.count();
    });
    this.copy();
  }
  // The last three days used, stored separately from the live journal and export date.
  async snapshotDates() {
    return (await this.library.toCollection().primaryKeys())
      .filter((k) => k.startsWith("daily-"))
      .sort()
      .reverse();
  }
  async snapshot(day: string, journal: Journal) {
    const valid = validate(journal, this.mode);
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      const key = "daily-" + day;
      const { active, ...base } = valid;
      await this.library.put(base, key);
      if (active) await this.drafts.put(active, key);
      else await this.drafts.delete(key);
      for (const old of (await this.snapshotDates()).slice(3)) {
        await this.library.delete(old);
        await this.drafts.delete(old);
      }
    });
  }
  async readSnapshot(key: string) {
    if (!key.startsWith("daily-")) throw Error("Unknown backup.");
    return this.db.transaction("r", this.library, this.drafts, async () =>
      validate(
        {
          ...(await this.library.get(key)),
          active: (await this.drafts.get(key)) ?? null,
        },
        this.mode,
      ),
    );
  }
  async beforeRestore() {
    return this.db.transaction("r", this.library, this.drafts, async () => {
      const base = await this.library.get("beforeRestore");
      if (!base) return null;
      const active = await this.drafts.get("beforeRestore");
      return validate({ ...base, active: active ?? null }, this.mode);
    });
  }
  async save(
    previous: Journal,
    next: unknown,
    options = { keepPrevious: false },
  ) {
    // Normalize field order before comparing the two snapshots.
    const expected = validate(previous, this.mode);
    const valid = validate(next, this.mode);
    await this.db.transaction("rw", this.library, this.drafts, async () => {
      if (JSON.stringify(await this.read()) !== JSON.stringify(expected))
        throw Error(
          "Data changed in another window. Reopen this screen and try again.",
        );
      // Keep the recovery copy and the replacement in one atomic transaction.
      if (options.keepPrevious) {
        const { active, ...base } = expected;
        await this.library.put(base, "beforeRestore");
        if (active) await this.drafts.put(active, "beforeRestore");
        else await this.drafts.delete("beforeRestore");
      }
      const { active, ...base } = valid;
      await this.library.put(base, "journal");
      if (active) await this.drafts.put(active, "current");
      else await this.drafts.delete("current");
      await this.count();
    });
    this.copy();
  }
  async writeDraft(expected: string, next: Session) {
    const valid = session.parse(next);
    let rest = false;
    await this.db.transaction("rw", this.drafts, this.library, async () => {
      const current = await this.drafts.get("current");
      if (
        current?.revision !== expected ||
        current.id !== valid.id ||
        valid.ended !== null
      )
        throw Error(
          "Workout changed in another tab. Reload to see the saved version.",
        );
      if (
        valid.timer.seconds &&
        valid.timer.seconds !== current.timer.seconds
      ) {
        rest = true;
        await this.library.update("journal", {
          restSeconds: valid.timer.seconds,
        });
      }
      await this.drafts.put(valid, "current");
      await this.count();
    });
    this.copy(rest);
  }
  private get cacheKey() {
    return "mygym-pending-" + this.mode;
  }
  isolatedCopy() {
    const key = Object.keys(localStorage).find((k) =>
      k.startsWith(this.cacheKey + "-isolated-"),
    );
    if (key) return { key, raw: localStorage.getItem(key)! };
  }
  dismissCopy(copy: { key: string; raw: string }) {
    if (localStorage.getItem(copy.key) === copy.raw)
      localStorage.removeItem(copy.key);
    if (copy.key === this.cacheKey) this.protectedRaw = undefined;
    return this.isolatedCopy();
  }
  // Keep a small synchronous copy until IndexedDB acknowledges the latest edit.
  cache(next: Session, revisions: string[]) {
    if (this.protectedRaw !== undefined)
      throw Error("Export the pending edit before reusing storage.");
    localStorage.setItem(this.cacheKey, JSON.stringify({ next, revisions }));
  }
  clearCache(revision: string) {
    if (this.protectedRaw !== undefined) return;
    const pending = localStorage.getItem(this.cacheKey);
    if (!pending) return;
    let saved;
    try {
      saved = JSON.parse(pending);
    } catch {
      return;
    }
    if (saved?.next?.revision === revision)
      localStorage.removeItem(this.cacheKey);
  }
  async recover() {
    const raw = localStorage.getItem(this.cacheKey);
    if (raw === null) return;
    try {
      const { next, revisions } = z
        .object({ next: session, revisions: z.array(id) })
        .parse(JSON.parse(raw));
      const j = await this.read();
      if (j.active?.revision !== next.revision) {
        if (
          j.active?.id !== next.id ||
          !revisions.includes(j.active.revision) ||
          next.blocks.some((b) => !j.exercises.some((e) => e.id === b.id))
        )
          throw Error("Unmatched draft");
        await this.writeDraft(j.active.revision, next);
      }
      if (localStorage.getItem(this.cacheKey) === raw)
        localStorage.removeItem(this.cacheKey);
    } catch {
      // Keep a separate copy before allowing new edits to reuse the pending key.
      const key = this.cacheKey + "-isolated-" + crypto.randomUUID();
      try {
        localStorage.setItem(key, raw);
        if (localStorage.getItem(this.cacheKey) === raw)
          localStorage.removeItem(this.cacheKey);
        return { key, raw };
      } catch {
        this.protectedRaw = raw;
        return { key: this.cacheKey, raw };
      }
    }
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
