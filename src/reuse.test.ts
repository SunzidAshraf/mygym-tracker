import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { start, repeatWorkout, makeTemplate, newSet } from "./session";
test("repeat and reusable templates preserve varied sets without sharing state", () => {
  const j = starter("personal"),
    s = start(j, j.routines[0]);
  s.ended = Date.now();
  s.notes = "old";
  const rows = s.blocks[0].sets;
  Object.assign(rows[0], {
    type: "Warm-up",
    completed: true,
    first: "20",
    second: "5",
  });
  rows.push({
    ...newSet(),
    first: "100",
    unit: "lb",
    second: "8",
    completed: true,
  });
  const r = makeTemplate(j, s, "Template");
  j.routines.push(r);
  j.history.push(s);
  const checked = validate(JSON.parse(JSON.stringify(j)), "personal");
  for (const next of [
    start(checked, checked.routines.at(-1)),
    repeatWorkout(j, s),
  ]) {
    expect(next.ended).toBeNull();
    expect(next.notes).toBeUndefined();
    expect(next.blocks[0].sets[1]).toMatchObject({
      completed: false,
      unit: "lb",
      first: "100",
    });
    expect(next.blocks[0].sets[0].type).toBe("Warm-up");
    expect(next.blocks[0].sets[0].id).not.toBe(rows[0].id);
  }
  j.exercises[0].archived = true;
  expect(() => repeatWorkout(j, s)).toThrow();
});
