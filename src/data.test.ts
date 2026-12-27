import "fake-indexeddb/auto";
import { test, expect, afterEach, vi } from "vitest";
import Dexie from "dexie";
import { Store, validate, starter } from "./data";
import {
  start,
  csv,
  newBlock,
  validEntry,
  lastSets,
  workoutMs,
  timeLabel,
  changeClock,
} from "./session";

test("v10 preserves draft, trash round trips and rejects duplicate sessions", async () => {
  const j = starter("personal");
  const { trash, active, ...base } = j;
  const draft = start(j, j.routines[0]);
  const old = new Dexie("mygym-personal");
  old.version(10).stores({ library: "", drafts: "" });
  await old.table("library").add({ ...base, version: 10 }, "journal");
  await old.table("drafts").add(draft, "current");
  old.close();
  const upgraded = await personal.read();
  expect(upgraded).toEqual(
    validate({ ...base, version: 10, active: draft }, "personal"),
  );
  expect(upgraded.active).toEqual(draft);
  const removed = { ...start(j), ended: Date.now() };
  await personal.save(upgraded, { ...upgraded, trash: [removed] });
  const saved = await personal.read();
  expect(validate(JSON.parse(JSON.stringify(saved)), "personal").trash).toEqual(
    [removed],
  );
  expect(() =>
    validate({ ...saved, history: [removed] }, "personal"),
  ).toThrow();
});
test("prefill follows the newest completed set even when a backup is reordered", () => {
  const j = starter("personal");
  const sessions = [40, 60, 80].map((kg, i) => {
    const s = start(j, j.routines[0]);
    s.started = s.ended = 100 + i;
    Object.assign(s.blocks[0].sets[0], {
      first: String(kg),
      second: "8",
      completed: i !== 2,
    });
    return s;
  });
  const restored = validate({ ...j, history: sessions }, "personal");
  const exercise = restored.history[0].blocks[0];
  expect(lastSets(restored.history, exercise)[0].first).toBe("60");
  expect(lastSets([...restored.history].reverse(), exercise)[0].first).toBe(
    "60",
  );
});

test("unrepresentable session and timer dates are rejected before replacing any data", async () => {
  const j = await personal.read();
  const s = start(j);
  const invalid = 8800000000000000;
  for (const changes of [
    { history: [{ ...s, ended: invalid }] },
    { active: { ...s, started: invalid } },
    { active: { ...s, timer: { left: 90000, deadline: invalid } } },
  ]) {
    await expect(personal.save(j, { ...j, ...changes })).rejects.toThrow();
    expect(await personal.read()).toEqual(j);
  }
});

test("competing starts and stale finishes leave the saved session intact", async () => {
  const j = await personal.read();
  const s = start(j, j.routines[0]);
  await personal.beginWorkout(s);
  await expect(personal.beginWorkout(start(j))).rejects.toThrow();
  const next = { ...s, revision: crypto.randomUUID() };
  await personal.writeDraft(s.revision, next);
  await expect(personal.endWorkout(s.revision, false)).rejects.toThrow();
  await expect(personal.endWorkout(s.revision, true)).rejects.toThrow();
  expect(await personal.readDraft()).toEqual(next);
  const active = await personal.read();
  await personal.save(active, { ...active, weights: { "2026-01-01": 60 } });
  const done = await personal.endWorkout(next.revision, false);
  const after = await personal.read();
  expect(after.active).toBeNull();
  expect(after.history).toEqual([done]);
  expect(after.weights).toEqual({ "2026-01-01": 60 });
  await expect(personal.endWorkout(next.revision, false)).rejects.toThrow();
});

test("upgrade a phase one database and a phase one export", async () => {
  const { active, history, calendar, weights, weightStep, ...base } =
    starter("personal");
  const original = { ...base, version: 1 };
  const old = new Dexie("mygym-personal");
  old.version(1).stores({ library: "" });
  await old.table("library").add(original, "journal");
  old.close();
  expect(await personal.read()).toEqual({
    ...base,
    active,
    history,
    calendar,
    weights,
    weightStep,
  });
  expect(validate(original, "personal")).toEqual(await personal.read());
});
test("a v9 journal keeps its active workout and concurrent widget changes", async () => {
  const { active, ...base } = starter("personal");
  const draft = start({ ...base, active });
  const db = new Dexie("mygym-personal");
  db.version(9).stores({ library: "", drafts: "" });
  await db.table("library").add(
    {
      ...base,
      version: 9,
      hidden: { sports: null, blood: "9999-01-01", recent: "2000-01-01" },
    },
    "journal",
  );
  await db.table("drafts").add(draft, "current");
  db.close();
  expect((await personal.read()).hidden).toEqual({ sports: true, blood: true });
  await Promise.all([
    personal.setVisible("sports", true),
    personal.setVisible("runs", false),
    personal.setVisible("week", false),
  ]);
  const saved = await personal.read();
  expect(saved.active).toEqual(draft);
  expect(saved.hidden).toEqual({ blood: true, runs: true, week: true });
  expect(validate(JSON.parse(JSON.stringify(saved)), "personal")).toEqual(
    saved,
  );
});

test("v7 active workout survives upgrade, clock changes, finish and backup", async () => {
  const j = starter("personal");
  const { active, ...base } = j;
  const draft = start(j, j.routines[0]);
  const now = Date.now();
  draft.started = now - 6104000;
  const old = new Dexie("mygym-personal");
  old.version(7).stores({ library: "", drafts: "" });
  await old.table("library").add({ ...base, version: 7 }, "journal");
  await old.table("drafts").add(draft, "current");
  old.close();
  const migrated = await personal.read();
  expect(migrated.active).toEqual(draft);
  expect(timeLabel(workoutMs(draft, now))).toBe("1:41:44");
  const original = draft.started;
  draft.stopwatch = changeClock(draft, "pause", now);
  expect(workoutMs(draft, now + 10000)).toBe(6104000);
  draft.stopwatch = changeClock(draft, "reset", now);
  expect(workoutMs(draft, now + 20000)).toBe(0);
  draft.stopwatch = changeClock(draft, "start", now - 3000);
  draft.stopwatch = changeClock(draft, "pause", now);
  const next = { ...draft, revision: crypto.randomUUID() };
  await personal.writeDraft(draft.revision, next);
  const done = await personal.endWorkout(next.revision, false);
  expect(done?.started).toBe(original);
  expect(workoutMs(done!, now + 30000)).toBe(3000);
  const saved = await personal.read();
  expect(validate(JSON.parse(JSON.stringify(saved)), "personal")).toEqual(
    saved,
  );
  expect(csv(saved.history)).toContain('"Workout seconds"');
});
test("v4 upgrade keeps history, body weights and the active draft", async () => {
  const j = starter("personal");
  const { active, weightStep, ...base } = j;
  const old = {
    ...base,
    version: 4,
    weights: { "2026-01-01": 70 },
    history: [{ ...start(j, j.routines[0]), ended: Date.now() }],
  };
  const draft = start(j, j.routines[1]);
  const db = new Dexie("mygym-personal");
  db.version(4).stores({ library: "", drafts: "" });
  await db.table("library").add(old, "journal");
  await db.table("drafts").add(draft, "current");
  db.close();
  const upgraded = await personal.read();
  expect(upgraded).toEqual({
    ...old,
    active: draft,
    version: 11,
    weightStep: 2.5,
  });
  expect(validate({ ...old, active: draft }, "personal")).toEqual(upgraded);
});
test("workout backup preserves active and finished sessions after wipe", async () => {
  const j = await personal.read();
  const done = start(j, j.routines[0]);
  done.ended = Date.now();
  done.blocks[0].notes = '=unsafe, "text"';
  const active = start(j, j.routines[1]);
  active.timer = { seconds: 145, left: 145000, deadline: null };
  await personal.save(j, {
    ...j,
    weightStep: 1.25,
    unit: "lb",
    height: 160,
    restSeconds: 145,
    waterGoal: 2500,
    water: { "2026-01-01": [250, 500] },
    meals: { "2026-01-01": [{ name: "Lunch", calories: 450 }] },
    active,
    history: [done],
  });
  const updated = { ...active, revision: crypto.randomUUID() };
  updated.blocks[0].sets[0].first = "12.";
  await personal.writeDraft(active.revision, updated);
  await expect(personal.writeDraft(active.revision, updated)).rejects.toThrow();
  const saved = personal.backup(await personal.read());
  const raw = JSON.stringify(saved);
  personal.close();
  await Dexie.delete("mygym-personal");
  personal = new Store("personal");
  await personal.save(
    await personal.read(),
    validate(JSON.parse(raw), "personal"),
  );
  expect(await personal.read()).toEqual(saved);
  expect(csv(saved.history)).toContain(`"'=unsafe, ""text"""`);
});
test("bodyweight, assisted and cardio fields are distinct", () => {
  for (const kind of ["Assisted", "Cardio", "Bodyweight"] as const) {
    const b = newBlock(
      starter("personal").exercises.find((e) => e.kind === kind)!,
      [],
    );
    const x = b.sets[0];
    expect(validEntry(b, x)).toBe(false);
    x.second = "5";
    expect(validEntry(b, x)).toBe(kind === "Bodyweight");
    x.first = "12.5";
    expect(validEntry(b, x)).toBe(kind !== "Bodyweight");
  }
});
test("restore keeps one separate recovery journal including any draft", async () => {
  const j = await personal.read();
  const original = { ...j, active: start(j, j.routines[0]) };
  await personal.save(j, original);
  expect(await personal.beforeRestore()).toBeNull();
  await personal.save(original, j, { keepPrevious: true });
  expect(await personal.beforeRestore()).toEqual(original);
  expect(await demo.beforeRestore()).toBeNull();
  await expect(personal.save(j, {}, { keepPrevious: true })).rejects.toThrow();
  await expect(
    personal.save(original, j, { keepPrevious: true }),
  ).rejects.toThrow();
  expect(await personal.beforeRestore()).toEqual(original);
  await personal.save(j, original, { keepPrevious: true });
  expect(await personal.beforeRestore()).toEqual(j);
  expect(await personal.read()).toEqual(original);
});
let personal = new Store("personal");
let demo = new Store("demo");
test("v3 schedule and journal survive adding the optional weight log", async () => {
  const j = starter("personal");
  const r = j.routines[0];
  j.calendar.overrides["2026-11-11"] = { id: r.id, name: r.name };
  const { active, weights, weightStep, ...oldData } = j;
  const db = new Dexie("mygym-personal");
  db.version(3).stores({ library: "", drafts: "" });
  await db.table("library").put({ ...oldData, version: 3 }, "journal");
  db.close();
  expect(await personal.read()).toEqual(j);
  j.weights["2026-11-11"] = 65.5;
  await personal.save(await personal.read(), j);
  personal.close();
  personal = new Store("personal");
  expect(await personal.read()).toEqual(j);
});
test("phase two draft and finished history survive upgrade into the calendar", async () => {
  const j = starter("personal");
  const active = start(j, j.routines[0]);
  const done = start(j, j.routines[1]);
  done.ended = Date.now();
  const { active: unused, calendar, weightStep, ...base } = j;
  const old = new Dexie("mygym-personal");
  old.version(2).stores({ library: "", drafts: "" });
  await old
    .table("library")
    .put({ ...base, version: 2, history: [done] }, "journal");
  await old.table("drafts").put(active, "current");
  old.close();
  expect(await personal.read()).toEqual({ ...j, history: [done], active });
});
test("recover pending keystrokes without replacing a different revision", async () => {
  const memory = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (k: string, v: string) => memory.set(k, v),
    getItem: (k: string) => memory.get(k),
    removeItem: (k: string) => memory.delete(k),
  });
  try {
    const j = await personal.read();
    const active = start(j, j.routines[0]);
    await personal.save(j, { ...j, active });
    const next = structuredClone(active);
    next.revision = crypto.randomUUID();
    next.blocks[0].notes = "just typed";
    personal.cache(next, [active.revision]);
    await personal.recover();
    expect((await personal.read()).active).toEqual(next);
    expect(memory.size).toBe(0);
    personal.cache(active, [crypto.randomUUID()]);
    await personal.recover();
    expect((await personal.read()).active).toEqual(next);
  } finally {
    vi.unstubAllGlobals();
  }
});
afterEach(async () => {
  personal.close();
  personal = new Store("personal");
  demo.close();
  demo = new Store("demo");
  for (const mode of ["personal", "demo"]) await Dexie.delete("mygym-" + mode);
});
test("separate demo and durable personal edits", async () => {
  const j = await personal.read();
  const edited = structuredClone(j);
  edited.exercises[0].archived = true;
  await personal.save(j, edited);
  personal.close();
  personal = new Store("personal");
  expect(await personal.read()).toEqual(edited);
  expect((await demo.read()).exercises[0].archived).toBe(false);
  expect(() => validate(j, "demo")).toThrow();
});
test("reject broken references, unknown fields, wrong versions and stale writes", async () => {
  const j = await personal.read();
  for (const changes of [
    { exercises: [] },
    { future: true },
    { version: j.version + 1 },
    { weightStep: 0 },
    { routines: [...j.routines, j.routines[0]] },
  ]) {
    await expect(personal.save(j, { ...j, ...changes })).rejects.toThrow();
    expect(await personal.read()).toEqual(j);
  }
  const saved = personal.backup(j);
  await personal.save(j, saved);
  await expect(personal.save(j, j)).rejects.toThrow(/another window/);
  expect(await personal.read()).toEqual(saved);
});
test("export, wipe, initialize, restore is lossless", async () => {
  const j = await personal.read();
  j.exercises[0].notes = "left & right";
  const snapshot = personal.backup(j);
  const json = JSON.stringify(snapshot);
  await personal.save(await personal.read(), snapshot);
  personal.close();
  personal = new Store("personal");
  await Dexie.delete("mygym-personal");
  const fresh = await personal.read();
  expect(fresh).not.toEqual(snapshot);
  await personal.save(fresh, validate(JSON.parse(json), "personal"));
  expect(await personal.read()).toEqual(snapshot);
});
