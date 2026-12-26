import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { start } from "./session";
import { activity, periodStart, groupRows } from "./dashboard";
test("weekly boundaries start on Monday and calendar months start on day one", () => {
  expect(periodStart("Week", "2026-01-01")).toBe("2025-12-29");
  expect(periodStart("Month", "2026-01-01")).toBe("2026-01-01");
  expect(periodStart("Year", "2026-08-23")).toBe("2026-01-01");
  expect(periodStart("All", "2026-08-23")).toBe("");
});
test("skip warm-ups and unchecked sets, keep drops and group across New Year", () => {
  const j = starter("personal");
  const s = start(j, j.routines[0]);
  const x = s.blocks[0].sets[0];
  Object.assign(x, {
    completed: true,
    first: "20",
    second: "5",
    type: "Warm-up",
  });
  s.started = s.ended = new Date(2026, 0, 1, 12).getTime();
  expect(activity([s], "All", "2026-01-02")).toHaveLength(0);
  x.type = "Drop";
  const rows = activity([s], "All", "2026-01-02");
  expect(rows[0].sets).toHaveLength(1);
  expect(groupRows(rows, "Week")).toEqual([["2025-12-29", 1]]);
  expect(groupRows(rows, "Month")).toEqual([["2026-01", 1]]);
  expect(activity([s], "Week", "2026-01-05")).toHaveLength(0);
});
test("personal data starts empty, samples are isolated, body log survives export", () => {
  const j = starter("personal"),
    demo = starter("demo");
  expect(j.history).toHaveLength(0);
  expect(demo.history.length).toBeGreaterThan(0);
  expect(validate(demo, "demo")).toEqual(demo);
  j.weights["2026-02-01"] = 62.5;
  expect(validate(JSON.parse(JSON.stringify(j)), "personal")).toEqual(j);
  expect(() =>
    validate({ ...j, weights: { "2026-02-31": -3 } }, "personal"),
  ).toThrow();
  const { weights, weightStep, ...old } = j;
  expect(validate({ ...old, version: 3 }, "personal").weights).toEqual({});
});
