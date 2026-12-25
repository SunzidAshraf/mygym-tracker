import { test, expect } from "vitest";
import { records, streak, type Lift } from "./records";
function lift(session: number, kg: number, reps: number): Lift {
  return {
    session,
    exercise: "Bench",
    kg,
    reps,
    completed: true,
    warmup: false,
  };
}
const baseline = [lift(1, 40, 12), lift(1, 50, 10), lift(1, 60, 8)];
test("first workout sets all baselines without celebrating", () => {
  const r = records(baseline, "Bench");
  expect(r).toEqual({
    heaviest: 60,
    bestMax: 76,
    volume: 1460,
    repsByKg: { 40: 12, 50: 10, 60: 8 },
    events: [],
  });
});
test("ties, warm-ups, unfinished sets and other exercises never beat a record", () => {
  const ignored = [
    lift(2, 60, 8),
    { ...lift(2, 100, 10), warmup: true },
    { ...lift(2, 90, 10), completed: false },
    { ...lift(2, 80, 10), exercise: "Row" },
  ];
  expect(records([...baseline, ...ignored], "Bench")).toEqual(
    records(baseline, "Bench"),
  );
});
test("a new load has no rep baseline; a higher rep count at the same load counts", () => {
  const result = records(
    [...baseline, lift(2, 61, 1), lift(3, 60, 9)],
    "Bench",
  );
  expect(result.events).toEqual([
    { session: 2, metric: "heaviest", value: 61 },
    { session: 3, metric: "reps", kg: 60, value: 9 },
    { session: 3, metric: "bestMax", value: 78 },
  ]);
});
test("volume is per session and higher reps still contribute", () => {
  const result = records(
    [...baseline, lift(2, 30, 30), lift(2, 30, 30)],
    "Bench",
  );
  expect(result.volume).toBe(1800);
  expect(result.events).toEqual([
    { session: 2, metric: "volume", value: 1800 },
  ]);
});
test("deleting or editing the record session restores the prior record", () => {
  const all = [...baseline, lift(2, 65, 1), lift(3, 70, 1)];
  expect(records(all, "Bench").heaviest).toBe(70);
  expect(
    records(
      all.filter((x) => x.session !== 3),
      "Bench",
    ).heaviest,
  ).toBe(65);
  expect(records([...all.slice(0, -1), lift(3, 55, 1)], "Bench").heaviest).toBe(
    65,
  );
});
test("rest and upcoming days do not break a streak", () => {
  expect(streak(["completed", "rest", "completed", "today", "upcoming"])).toBe(
    2,
  );
  expect(streak(["completed", "missed", "rest", "completed"])).toBe(1);
  expect(streak(["completed", "missed", "today"])).toBe(0);
  expect(streak([])).toBe(0);
});
