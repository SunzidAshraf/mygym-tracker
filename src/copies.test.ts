import "fake-indexeddb/auto";
import { test, expect, afterEach } from "vitest";
import { Store } from "./data";
import { pack, unpack, type Copies, type Copy } from "./copies";
import { start } from "./session";

const files = new Map<string, Copy>();
const copies: Copies = {
  read: async (name) => files.get(name) ?? null,
  write: async (name, copy) => {
    if (copy.number > (files.get(name)?.number ?? -1)) files.set(name, copy);
  },
};
let store: Store | undefined;
const open = async () => {
  store?.close();
  store = new Store("personal", copies);
  const restored = await store.repair();
  await store.copied();
  return { store, restored };
};
const wipe = async () => {
  store?.close();
  store = undefined;
  await new Promise((resolve) => {
    indexedDB.deleteDatabase("mygym-personal").onsuccess = resolve;
  });
};
afterEach(async () => {
  await wipe();
  files.clear();
});

test("a copy is only accepted when complete and unchanged", () => {
  const bytes = pack(7, "ওজন 50 kg\nline");
  expect(unpack(bytes)).toEqual({ number: 7, text: "ওজন 50 kg\nline" });
  expect(unpack(bytes.slice(0, -1))).toBeNull();
  const changed = bytes.slice();
  changed[changed.length - 2] ^= 1;
  expect(unpack(changed)).toBeNull();
  expect(unpack(new Uint8Array(82))).toBeNull();
  expect(unpack(new Uint8Array())).toBeNull();
});
test("a deleted database comes back with history, settings and the open workout", async () => {
  const first = await open();
  expect(first.restored).toBe(false);
  const j = await first.store.read();
  const done = start(j, j.routines[0]);
  await first.store.beginWorkout(done);
  await first.store.endWorkout(done.revision, false);
  await first.store.setVisible("blood", false);
  const draft = start(await first.store.read(), j.routines[1]);
  await first.store.beginWorkout(draft);
  const next = { ...draft, revision: crypto.randomUUID(), notes: "latest" };
  await first.store.writeDraft(draft.revision, next);
  await first.store.copied();
  const before = await first.store.read();
  await wipe();
  const second = await open();
  expect(second.restored).toBe(true);
  expect(await second.store.read()).toEqual(before);
  expect(before.history).toHaveLength(1);
  expect(before.active?.notes).toBe("latest");
  // The next start has nothing left to repair.
  expect((await open()).restored).toBe(false);
  expect(await store!.read()).toEqual(before);
});
test("only the lost end of the journal is replaced", async () => {
  await open();
  const j = await store!.read();
  const draft = start(j);
  await store!.beginWorkout(draft);
  await store!.copied();
  const next = { ...draft, revision: crypto.randomUUID(), notes: "newer" };
  files.set("personal-workout", {
    number: files.get("personal-workout")!.number + 1,
    text: JSON.stringify(next),
  });
  expect((await open()).restored).toBe(true);
  expect((await store!.read()).active?.notes).toBe("newer");
});
test("a workout finished just before the power cut is not opened again", async () => {
  await open();
  const draft = start(await store!.read());
  await store!.beginWorkout(draft);
  await store!.copied();
  const open_ = files.get("personal-workout")!;
  await store!.endWorkout(draft.revision, false);
  await store!.copied();
  files.set("personal-workout", open_);
  await wipe();
  expect((await open()).restored).toBe(true);
  const after = await store!.read();
  expect(after.active).toBeNull();
  expect(after.history).toHaveLength(1);
});
test("an old or unusable copy never replaces the journal", async () => {
  await open();
  const j = await store!.read();
  const old = new Map(files);
  await store!.setVisible("blood", false);
  await store!.copied();
  old.forEach((copy, name) => files.set(name, copy));
  expect((await open()).restored).toBe(false);
  expect((await store!.read()).hidden.blood).toBe(true);
  expect(JSON.parse(files.get("personal-journal")!.text).hidden.blood).toBe(
    true,
  );
  files.set("personal-journal", { number: 9999, text: "{" });
  expect((await open()).restored).toBe(false);
  expect((await store!.read()).created).toBe(j.created);
});
test("entries made in a new journal are kept when the old one returns", async () => {
  await open();
  const old = await store!.read();
  for (const show of [false, true, false, true])
    await store!.setVisible("blood", show);
  await store!.copied();
  await wipe();
  // Without the second copy the app starts an empty journal, and the user logs in it.
  const plain = new Store("personal");
  const s = start(await plain.read());
  await plain.beginWorkout(s);
  await plain.endWorkout(s.revision, false);
  plain.close();
  expect((await open()).restored).toBe(true);
  expect((await store!.read()).created).toBe(old.created);
  expect((await store!.beforeRestore())?.history).toHaveLength(1);
});
test("a transient file error retries the newest preferences without another tap", async () => {
  await open();
  store!.close();
  let failed = false;
  store = new Store("personal", {
    ...copies,
    async write(name, copy) {
      if (!failed) {
        failed = true;
        throw Error("File temporarily locked");
      }
      await copies.write(name, copy);
    },
  });
  await store.setVisible("calculator", false);
  await store.copied();
  expect(failed).toBe(true);
  await wipe();
  const recovered = await open();
  expect((await recovered.store.read()).hidden.calculator).toBe(true);
});
test("rolling backups keep the newest three days and preserve export dates", async () => {
  const { store } = await open();
  const current = await store.read();
  for (const day of ["01", "02", "03", "04"])
    await store.snapshot("2027-01-" + day, {
      ...current,
      stepGoal: Number(day) * 1000,
    });
  expect(await store.snapshotDates()).toEqual([
    "daily-2027-01-04",
    "daily-2027-01-03",
    "daily-2027-01-02",
  ]);
  expect((await store.readSnapshot("daily-2027-01-02")).stepGoal).toBe(2000);
  expect(await store.read()).toEqual(current);
});
