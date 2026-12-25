import Dexie, { type Table } from "dexie";
import { z } from "zod";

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
    version: z.literal(1),
    mode: z.enum(["personal", "demo"]),
    lastBackup: z.iso.datetime().nullable(),
    created: z.iso.datetime(),
    exercises: z.array(exercise),
    routines: z.array(routine),
  })
  .superRefine((data, ctx) => {
    const ids = new Set(data.exercises.map((e) => e.id));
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
  return {
    app: "MyGym Tracker",
    version: 1,
    created: new Date().toISOString(),
    lastBackup: null,
    mode,
    exercises,
    routines,
  };
}

export function validate(input: unknown, mode: Mode) {
  const result = schema.safeParse(input);
  if (!result.success) throw Error("Invalid or unsupported MyGym backup.");
  if (result.data.mode !== mode)
    throw Error("This backup belongs to a different mode.");
  return result.data;
}

export class Store {
  private db: Dexie;
  private library: Table<Journal, string>;
  constructor(readonly mode: Mode) {
    this.db = new Dexie("mygym-" + mode);
    this.db.version(1).stores({ library: "" });
    this.library = this.db.table("library");
    this.db.on("populate", () => this.library.add(starter(mode), "journal"));
  }
  async read() {
    return validate(await this.library.get("journal"), this.mode);
  }
  async save(previous: Journal, next: unknown) {
    const valid = validate(next, this.mode);
    await this.db.transaction("rw", this.library, async () => {
      if (JSON.stringify(await this.read()) !== JSON.stringify(previous))
        throw Error(
          "Data changed in another window. Reopen this screen and try again.",
        );
      await this.library.put(valid, "journal");
    });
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
