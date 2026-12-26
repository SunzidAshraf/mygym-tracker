import { expect, test } from "vitest";
import { bmi, displayWeight, loadText, toKg } from "./units";
import { starter, validate } from "./data";
import { start, csv, newSet } from "./session";
import { totals, personalBests } from "./stats";
test("pounds and kilograms share one calculation basis without mutating entries", () => {
  const j = starter("personal");
  const s = start(j, j.routines[0]);
  s.ended = s.started;
  const x = {
    ...newSet(),
    completed: true,
    first: "100",
    second: "10",
    unit: "lb" as const,
  };
  s.blocks[0].sets = [x];
  expect(toKg(100, "lb")).toBe(45.359237);
  expect(displayWeight(totals([s]).volume, "lb")).toBe(1000);
  expect(loadText(x, "kg")).toBe("45.359");
  expect(csv([s], "lb")).toContain('"100","","10"');
  expect(csv([s])).toContain('"45.359"');
  const repeat = structuredClone(s);
  repeat.started++;
  repeat.ended = repeat.started;
  expect(personalBests([s, repeat]).timeline).toEqual([]);
  expect(loadText(x, "lb")).toBe("100");
  expect(bmi(64, 160)).toBe(25);
});
test("version 5 backups open with kg, 90 seconds and no food entries", () => {
  const j = starter("personal");
  const { height, unit, meals, water, waterGoal, restSeconds, ...v5 } = j;
  expect(validate({ ...v5, version: 5 }, "personal")).toEqual(j);
  for (const invalid of [
    { unit: "stone" },
    { waterGoal: -5 },
    { restSeconds: 0 },
    { meals: { "2026-01-01": [{ name: "A", calories: -1 }] } },
  ])
    expect(() => validate({ ...j, ...invalid }, "personal")).toThrow();
});
