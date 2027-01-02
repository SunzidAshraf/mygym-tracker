import { test, expect } from "vitest";
import { starter, validate } from "./data";
import {
  grade,
  estimates,
  source,
  strengthHistory,
  eligible,
  currentWeight,
  thresholds,
} from "./strength";
import { toKg } from "./units";
import { visible } from "./extras";
test("100 x 8 compares both formulas and body weights", () => {
  const result = estimates(100, 8)!;
  expect(result.epley).toBeCloseTo(126.67);
  expect(result.brzycki).toBeCloseTo(124.14);
  expect(grade("Squat", result.epley, 70).level).toBe("Advanced");
  expect(grade("Squat", result.epley, 75).level).toBe("Intermediate");
  expect(estimates(60, 1)).toEqual({ epley: 60, brzycki: 60 });
  for (const r of [0, 1.5, 13]) expect(estimates(100, r)).toBeNull();
});
test("boundaries, strict final tier, lb and cap", () => {
  expect(
    [20, 65, 87.5, 122.5, 175, 210, 210.01].map(
      (n) => grade("Squat", n, 70).index,
    ),
  ).toEqual([0, 1, 2, 3, 4, 4, 5]);
  expect(grade("Bench Press", toKg(225, "lb"), toKg(150, "lb")).index).toBe(3);
  expect(thresholds("Deadlift", 200)[4]).toBeCloseTo(3.5 * toKg(250, "lb"));
  expect(grade("Squat", 50, 40).index).toBe(2);
});
test("optional preferences round trip and leave older backups unchanged", () => {
  const j = starter("personal");
  expect(visible(validate(j, "personal"), "strengthWidget")).toBe(false);
  const saved = validate(
    {
      ...j,
      strengthWidget: true,
      liftMap: { Squat: null },
      hidden: { calculator: true },
    },
    "personal",
  );
  expect(visible(saved, "strengthWidget")).toBe(true);
  expect(visible(saved, "calculator")).toBe(false);
  expect(source(saved, "Squat")).toBeUndefined();
  expect(
    currentWeight(
      { ...j, weights: { "2026-01-01": 70, "2026-02-01": 72 } },
      "2026-01-15",
    ),
  ).toBe(70);
  expect(eligible({ ...j.exercises[0], equipment: "Smith machine" })).toBe(
    false,
  );
});
test("edits, warm-ups, incomplete sets and deletion recalculate history", () => {
  const j = starter("demo");
  const history = () => strengthHistory(j, "2099-01-01")[1].best;
  const id = source(j, "Bench Press");
  j.history = j.history
    .filter((s) => s.blocks.some((b) => b.id === id))
    .slice(0, 2);
  const first = j.history[0].blocks.find((b) => b.id === id)!;
  const second = j.history[1].blocks.find((b) => b.id === id)!;
  for (const block of [first, second])
    block.sets = [{ ...block.sets[0], first: "60", second: "8" }];
  const set = second.sets[0];
  set.first = "100";
  expect(history()?.max).toBeCloseTo(126.67);
  set.type = "Warm-up";
  expect(history()?.max).toBe(76);
  set.type = "Work";
  set.completed = false;
  expect(history()?.max).toBe(76);
  set.completed = true;
  set.second = "1";
  expect(history()?.max).toBe(100);
  j.history.pop();
  expect(history()?.max).toBe(76);
});
