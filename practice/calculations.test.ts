import { describe, expect, test } from "vitest";
import {
  estimatedMax,
  summarize,
  backupDue,
  type GymSet,
} from "./calculations";

describe("backup reminder", () => {
  const now = Date.parse("2026-05-15T10:00:00Z");
  const created = Date.parse("2026-05-01T10:00:00Z");
  test("first reminder is due exactly 14 days after setup", () => {
    expect(backupDue(created, null, now - 1)).toBe(false);
    expect(backupDue(created, null, now)).toBe(true);
  });
  test("a confirmed backup restarts the clock", () => {
    expect(backupDue(created, now - 1000, now)).toBe(false);
    expect(backupDue(created, now, Date.parse("2026-05-29T10:00:00Z"))).toBe(
      true,
    );
  });
});

describe("estimated one-rep max in kg", () => {
  test.each([
    [60, 1, 60],
    [60, 2, 64],
    [60, 8, 76],
    [40, 12, 56],
  ])("%i kg for %i reps gives %i kg", (kg, reps, result) => {
    expect(estimatedMax(kg, reps)).toBeCloseTo(result);
  });
  test.each([0, 13, 20])("exclude %i reps", (reps) => {
    expect(estimatedMax(60, reps)).toBeNull();
  });
});

function lift(kg: number, reps: number): GymSet {
  return { kind: "weighted", kg, reps, completed: true, warmup: false };
}
describe("session totals", () => {
  test("bench acceptance case", () => {
    const bench = [lift(40, 12), lift(50, 10), lift(60, 8)];
    expect(summarize(bench)).toEqual({
      sets: 3,
      reps: 30,
      volume: 1460,
      bestMax: 76,
    });
  });
  test("skip unfinished sets and warm-ups", () => {
    expect(
      summarize([
        { ...lift(80, 4), completed: false },
        { ...lift(70, 6), warmup: true },
      ]),
    ).toEqual({ sets: 0, reps: 0, volume: 0, bestMax: null });
  });
  test("high reps count toward volume, use one dumbbell weight", () => {
    expect(summarize([lift(10, 15)])).toEqual({
      sets: 1,
      reps: 15,
      volume: 150,
      bestMax: null,
    });
  });
  test("bodyweight and cardio add no volume or max", () => {
    expect(
      summarize([
        { kind: "bodyweight", reps: 6, completed: true, warmup: false },
        { kind: "cardio", seconds: 600, km: 2, completed: true, warmup: false },
      ]),
    ).toEqual({ sets: 2, reps: 6, volume: 0, bestMax: null });
  });
});
