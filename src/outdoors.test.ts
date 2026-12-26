import { expect, test } from "vitest";
import { starter, validate } from "./data";
import { start, csv } from "./session";
import { cardioTotals, logActivity } from "./outdoors";
import { dayState, setWeekly, weekday } from "./calendar";
import { personalBests, totals } from "./stats";
const input = {
  name: "Football",
  finish: "2026-01-13T16:15",
  minutes: "45",
  distance: "",
  notes: "Second half",
};
const now = new Date("2026-01-13T17:00").getTime();
test("outdoor log preserves gym drafts, schedule and older MyGym backups", () => {
  const j = starter("personal");
  j.active = start(j, j.routines[0]);
  const day = "2026-01-13";
  setWeekly(j.calendar, day, weekday(day), j.routines[0]);
  const old = validate({ ...j, app: "MyGym Tracker" }, "personal");
  expect(old).toEqual(j);
  const next = logActivity(old, input, now);
  expect(next.active).toEqual(j.active);
  expect(dayState(next, day, day)).toBe("Today");
  expect(next.history[0].started).toBe(new Date("2026-01-13T15:30").getTime());
  expect(validate(JSON.parse(JSON.stringify(next)), "personal")).toEqual(next);
  expect(csv(next.history)).toContain("Football");
  expect(cardioTotals(next.history)).toEqual({
    entries: 1,
    distances: 0,
    minutes: 45,
    km: 0,
  });
  expect(totals(next.history).volume).toBe(0);
  expect(personalBests(next.history).timeline).toEqual([]);
  const race = logActivity(
    next,
    { ...input, name: "Marathon", minutes: "240", distance: "42,195" },
    now,
  );
  expect(cardioTotals(race.history)).toEqual({
    entries: 2,
    distances: 1,
    minutes: 285,
    km: 42.195,
  });
  expect(logActivity(race, input, now).exercises).toHaveLength(
    race.exercises.length,
  );
});
test("invalid activity input does not create a session", () => {
  const j = starter("personal");
  for (const patch of [
    { name: " " },
    { distance: "-1" },
    { minutes: "0" },
    { finish: "2026-01-14T01:00" },
  ])
    expect(() => logActivity(j, { ...input, ...patch }, now)).toThrow();
  expect(j.history).toEqual([]);
});
