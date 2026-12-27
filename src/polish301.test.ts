import { test, expect } from "vitest";
import { starter } from "./data";
import { matches } from "./extras";
import { months } from "./reports";
import { csv, makeTemplate, newSet, start } from "./session";

function finished(started: number) {
  const j = starter("personal");
  const s = start(j, j.routines[1]);
  s.started = started;
  s.ended = started + 60000;
  s.blocks[0].sets = [
    { ...newSet(), first: "50", second: "8", completed: true },
  ];
  s.notes = 'Felt "strong"\nগরম';
  return { j, s };
}
test("search finds every word in any order", () => {
  const bench = ["Bench Press", "Chest", "Barbell"];
  for (const q of ["barbell chest", "  bench  ", "PRESS bar", ""])
    expect(matches(q, ...bench)).toBe(true);
  expect(matches("barbell legs", ...bench)).toBe(false);
  expect(matches("cable", "Row", undefined)).toBe(false);
});
test("report months run from this month back to the first session", () => {
  const { s } = finished(new Date(2026, 10, 5, 9).getTime());
  expect(months([s], "2027-02-01")).toEqual([
    "2027-02",
    "2027-01",
    "2026-12",
    "2026-11",
  ]);
  expect(months([], "2026-12-27")).toEqual(["2026-12"]);
});
test("workout notes are exported and long routine names are explained", () => {
  const { j, s } = finished(Date.UTC(2026, 10, 5));
  const [head, row] = csv([s]).split("\r\n");
  expect(head.endsWith('"Workout notes"')).toBe(true);
  expect(row.endsWith('"Felt ""strong""\nগরম"')).toBe(true);
  expect(() => makeTemplate(j, s, "x".repeat(81))).toThrow("80 characters");
  expect(makeTemplate(j, s, "x".repeat(80)).name).toHaveLength(80);
});
