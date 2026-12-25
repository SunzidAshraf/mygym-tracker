import "fake-indexeddb/auto";
import { test, expect, afterEach } from "vitest";
import Dexie from "dexie";
import { Store, validate } from "./data";
let personal = new Store("personal");
let demo = new Store("demo");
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
    { version: 2 },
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
