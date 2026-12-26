import { expect, test } from "vitest";
import { starter } from "./data";
import { start, newBlock } from "./session";
import { setWeekly, override } from "./calendar";
import { scheduledStreak, personalBests, totals } from "./stats";
test("rest days, extra days, scheduled moves and midnight affect the streak correctly", () => {
  const j = starter("personal"),
    first = "2026-01-05";
  setWeekly(j.calendar, first, 0, j.routines[0]);
  setWeekly(j.calendar, first, 2, j.routines[1]);
  const days = new Set([first, "2026-01-06"]);
  expect(scheduledStreak(j, days, "2026-01-07")).toBe(1);
  expect(scheduledStreak(j, days, "2026-01-08")).toBe(0);
  override(j.calendar, first, "2026-01-07");
  override(j.calendar, first, "2026-01-08", j.routines[2]);
  days.add("2026-01-08");
  expect(scheduledStreak(j, days, "2026-01-08")).toBe(2);
});
test("cardio, assistance, bodyweight and decimal dumbbell loads stay distinct", () => {
  const j = starter("personal");
  const sessions = [8, 9].map((n) => {
    const s = start(j);
    s.started = s.ended = n;
    for (const kind of [
      "Weighted",
      "Bodyweight",
      "Assisted",
      "Cardio",
    ] as const) {
      const b = newBlock(
        j.exercises.find((e) => e.kind === kind)!,
        [],
      );
      Object.assign(b.sets[0], {
        first: kind === "Bodyweight" ? "" : kind === "Weighted" ? "2,5" : "20",
        second: String(n),
        completed: true,
        type: "Drop",
      });
      s.blocks.push(b);
    }
    return s;
  });
  const result = personalBests(sessions.reverse());
  expect(totals(sessions)).toMatchObject({ sets: 8, reps: 51, volume: 42.5 });
  expect(result.bests).toHaveLength(3);
  expect(result.timeline.filter((e) => e.metric === "reps")).toHaveLength(3);
  expect(
    result.timeline
      .filter((e) => e.kind !== "Weighted")
      .every((e) => e.metric === "reps"),
  ).toBe(true);
});
test("decimal ties stay ties and multiple improving sets yield a single event per metric", () => {
  const j = starter("personal");
  const a = start(j, j.routines[0]);
  a.started = a.ended = 10;
  Object.assign(a.blocks[0].sets[0], {
    first: "0.1",
    second: "3",
    completed: true,
  });
  const b = structuredClone(a);
  b.id = crypto.randomUUID();
  b.started = b.ended = 20;
  Object.assign(b.blocks[0].sets[0], { first: "0.3", second: "1" });
  expect(
    personalBests([a, b]).timeline.some((e) => e.metric === "volume"),
  ).toBe(false);
  b.blocks[0].sets.push({
    ...b.blocks[0].sets[0],
    id: crypto.randomUUID(),
    first: "0.5",
  });
  expect(
    personalBests([a, b])
      .timeline.filter((e) => e.metric === "heaviest")
      .map((e) => e.value),
  ).toEqual([0.5]);
});
