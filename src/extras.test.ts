import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { pace, visible, reminder, permanentChoices } from "./extras";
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
test("old journals upgrade, manual switches replace scheduled hiding, private dates survive JSON", () => {
  const j = starter("personal");
  const { hidden, donations, ...old } = j;
  expect(validate({ ...old, version: 8 }, "personal")).toEqual(j);
  const choices = { blood: null, sports: "2026-10-03", runs: "2026-10-02" };
  j.hidden = permanentChoices(choices, "2026-10-02");
  expect(j.hidden).toEqual({ blood: true, sports: true });
  expect(
    validate(
      {
        ...j,
        version: 9,
        hidden: { blood: null, sports: "9999-01-01", runs: "2001-01-01" },
      },
      "personal",
    ),
  ).toEqual(j);
  j.donations = ["2025-10-31"];
  expect(visible(j, "blood")).toBe(false);
  expect(visible(j, "sports")).toBe(false);
  expect(visible(j, "runs")).toBe(true);
  expect(validate(JSON.parse(JSON.stringify(j)), "personal")).toEqual(j);
  expect(() =>
    validate({ ...j, donations: ["2025-02-30"] }, "personal"),
  ).toThrow();
  expect(() =>
    validate({ ...j, donations: [...j.donations, ...j.donations] }, "personal"),
  ).toThrow();
});
