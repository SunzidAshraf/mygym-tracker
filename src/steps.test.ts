import { test, expect } from "vitest";
import { combine, distance, calibration, withSteps } from "./steps";
import { starter, validate } from "./data";
test("calibration uses individual footfalls and rejects invalid input", () => {
  expect(calibration(150, 200)).toBe(75);
  expect(distance(10000, 75)).toBe(7.5);
  expect(calibration(0, 20)).toBeNull();
  expect(calibration(100, 0)).toBeNull();
  expect(calibration(10, 1)).toBeNull();
});
test("overlapping days are never counted twice", () => {
  const day = "2027-01-01";
  const saved = { [day]: { steps: 1200, metres: 330 } };
  const phone = {
    [day]: { steps: 1000, metres: 350 },
    "2027-01-02": { steps: 120, metres: 0 },
  };
  const result = combine(saved, phone);
  expect(result[day]).toEqual({ steps: 1200, metres: 350 });
  expect(combine(result, phone)).toEqual(result);
  expect(saved[day].metres).toBe(330);
});
test("old and new backup validation and demo isolation", async () => {
  const j = starter("personal");
  expect(validate(j, "personal").stepDays).toBeUndefined();
  const updated = {
    ...j,
    stepGoal: 8000,
    stepLength: 72,
    stepDays: { "2027-01-01": { steps: 70, metres: 21 } },
  };
  expect(validate(JSON.parse(JSON.stringify(updated)), "personal")).toEqual(
    updated,
  );
  expect(() =>
    validate(
      { ...updated, stepDays: { "2027-01-01": { steps: -2, metres: 0 } } },
      "personal",
    ),
  ).toThrow();
  expect(() => validate({ ...updated, stepGoal: 0 }, "personal")).toThrow();
  expect((await withSteps(starter("demo"))).stepDays).toBeUndefined();
});
