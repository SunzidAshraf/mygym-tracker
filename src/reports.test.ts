import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { start } from "./session";
import { heatDays, monthly, exerciseSeries } from "./reports";
import { dateOf } from "./calendar";
import { logActivity } from "./outdoors";
test("one local day, two sessions, earlier PR baseline, no warm-ups or deleted work", () => {
  const j = starter("personal");
  for (const [date, kg] of [
    ["2026-01-31", "20"],
    ["2026-02-01", "30"],
    ["2026-02-02", "40"],
  ]) {
    const s = start(j, j.routines[0]);
    s.started = +dateOf(date);
    s.ended = s.started + 60000;
    Object.assign(s.blocks[0].sets[0], {
      type: kg === "40" ? "Warm-up" : "Work",
      completed: true,
      first: kg,
      second: "10",
    });
    j.history.push(s);
  }
  const { history } = logActivity(
    j,
    {
      name: "Running",
      distance: "5",
      minutes: "25",
      finish: "2026-02-01T14:00",
      notes: "",
    },
    +dateOf("2026-02-04"),
  );
  expect(monthly(history, "2026-02", "2026-02-03")).toMatchObject({
    gym: 1,
    days: 1,
    sessions: 2,
    volume: 300,
    records: 3,
    runKm: 5,
    duration: 1560000,
  });
  expect(
    heatDays(history, "2026-02-03").find((d) => d.day === "2026-02-01")?.names
      .length,
  ).toBe(2);
  expect(
    [...exerciseSeries(history, "2026-02-03", "2026-02-01").values()].map(
      (g) => g.points[0].value,
    ),
  ).toEqual([300, 25]);
  j.trash.push(j.history.splice(1, 1)[0]);
  expect(monthly(j.history, "2026-02", "2026-02-03").sessions).toBe(0);
  expect(() =>
    validate(
      { ...j, layout: ["week", "week", "recent", "stats", "records"] },
      "personal",
    ),
  ).toThrow();
});
