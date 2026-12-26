import { expect, test } from "vitest";
import { starter, validate } from "./data";
import {
  dayState,
  planned,
  setWeekly,
  override,
  move,
  weekday,
  offset,
} from "./calendar";
import { start } from "./session";
test("Monday to Sunday local dates and template changes preserve past days", () => {
  const j = starter("personal");
  expect(weekday("2026-12-27")).toBe(6);
  expect(offset("2026-12-31", 1)).toBe("2027-01-01");
  const c = j.calendar;
  setWeekly(c, "2026-12-14", 0, j.routines[0]);
  setWeekly(c, "2026-12-21", 0, j.routines[1]);
  expect(planned(c, "2026-12-14")?.name).toBe("Back & Biceps");
  expect(planned(c, "2026-12-21")?.name).toBe("Chest & Triceps");
  expect(dayState(j, "2026-12-14", "2026-12-21")).toBe("Missed");
  expect(dayState(j, "2026-12-21", "2026-12-21")).toBe("Today");
  expect(dayState(j, "2026-12-28", "2026-12-21")).toBe("Upcoming");
  expect(dayState(j, "2026-12-29", "2026-12-21")).toBe("Rest");
});
test("one-date overrides and moves survive restore and cannot target yesterday", () => {
  const j = starter("personal"),
    c = j.calendar,
    today = "2026-12-21";
  setWeekly(c, today, 0, j.routines[0]);
  override(c, today, today, j.routines[2]);
  move(c, today, today, "2026-12-22");
  expect(planned(c, today)).toBeNull();
  expect(planned(c, "2026-12-22")?.name).toBe("Legs");
  expect(planned(c, "2026-12-28")?.name).toBe("Back & Biceps");
  expect(() => move(c, today, "2026-12-22", "2026-12-20")).toThrow();
  expect(() => override(c, today, "2026-12-20")).toThrow();
  expect(validate(JSON.parse(JSON.stringify(j)), "personal")).toEqual(j);
});
test("a completed work set changes day status, warm-ups and incomplete sets do not", () => {
  const j = starter("personal"),
    key = "2026-12-21";
  setWeekly(j.calendar, key, 0, j.routines[0]);
  const s = start(j, j.routines[0]);
  s.started = s.ended = new Date(key + "T11:00:00").getTime();
  j.history.push(s);
  const x = s.blocks[0].sets[0];
  expect(dayState(j, key, key)).toBe("Today");
  Object.assign(x, {
    completed: true,
    type: "Warm-up",
    first: "40",
    second: "12",
  });
  expect(dayState(j, key, key)).toBe("Today");
  x.type = "Work";
  expect(dayState(j, key, key)).toBe("Completed");
  j.history = [];
  expect(dayState(j, key, key)).toBe("Today");
});
test("phase two export retains active session when upgrading", () => {
  const { calendar, weights, weightStep, ...j } = starter("personal");
  const active = start({ ...j, calendar, weights, weightStep }, j.routines[0]);
  const upgraded = validate({ ...j, version: 2, active }, "personal");
  expect(upgraded.active).toEqual(active);
  expect(upgraded.calendar).toEqual(calendar);
});
