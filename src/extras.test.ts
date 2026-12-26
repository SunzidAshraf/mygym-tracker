import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { pace, visible, reminder } from "./extras";
test("calendar months preserve day or clamp over leap years", () => {
  expect(reminder("2023-10-31")).toBe("2024-02-29");
  expect(reminder("2024-10-31")).toBe("2025-02-28");
  expect(reminder("2026-09-16")).toBe("2027-01-16");
});
test("pace rounds the entire duration to seconds per kilometre", () => {
  expect(pace("25", "5")).toBe("5:00 /km");
  expect(pace("240", "42.195")).toBe("5:41 /km");
  expect(pace("9,999", "2")).toBe("5:00 /km");
  for (const d of ["0", "", "-1"]) expect(pace("5", d)).toBe("");
});
test("old journals upgrade, hidden features return on schedule, private dates survive JSON", () => {
  const j = starter("personal");
  const { hidden, donations, ...old } = j;
  expect(validate({ ...old, version: 8 }, "personal")).toEqual(j);
  j.hidden = { blood: null, sports: "2026-10-03" };
  j.donations = ["2025-10-31"];
  expect(visible(j, "blood", "2026-10-03")).toBe(false);
  expect(visible(j, "sports", "2026-10-02")).toBe(false);
  expect(visible(j, "sports", "2026-10-03")).toBe(true);
  expect(validate(JSON.parse(JSON.stringify(j)), "personal")).toEqual(j);
  expect(() =>
    validate({ ...j, donations: ["2025-02-30"] }, "personal"),
  ).toThrow();
  expect(() =>
    validate({ ...j, donations: [...j.donations, ...j.donations] }, "personal"),
  ).toThrow();
});
