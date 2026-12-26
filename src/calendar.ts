import type { Journal, Routine } from "./data";
import { z } from "zod";
const choice = z
  .strictObject({ id: z.uuid(), name: z.string().trim().min(1).max(80) })
  .nullable();
export const calendar = z
  .strictObject({
    rules: z.array(
      z.strictObject({
        from: z.iso.date(),
        weekday: z.int().min(0).max(6),
        plan: choice,
      }),
    ),
    overrides: z.record(z.iso.date(), choice),
  })
  .refine(
    (c) =>
      new Set(c.rules.map((r) => r.from + r.weekday)).size === c.rules.length,
  );
type Calendar = z.infer<typeof calendar>;
export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export function localDate(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function dateOf(key: string) {
  return new Date(key + "T12:00:00");
}
export function offset(key: string, n: number) {
  const date = dateOf(key);
  date.setDate(date.getDate() + n);
  return localDate(date);
}
export function weekday(key: string) {
  return (dateOf(key).getDay() + 6) % 7;
}
export function template(c: Calendar, on: string, day: number) {
  return (
    c.rules
      .filter((r) => r.from <= on && r.weekday === day)
      .sort((a, b) => b.from.localeCompare(a.from))[0]?.plan ?? null
  );
}
export function planned(c: Calendar, key: string) {
  return Object.hasOwn(c.overrides, key)
    ? c.overrides[key]
    : template(c, key, weekday(key));
}
export function dayState(j: Journal, key: string, today: string) {
  if (
    j.history.some(
      (s) =>
        !s.outdoor &&
        localDate(new Date(s.started)) === key &&
        s.blocks.some((b) =>
          b.sets.some((x) => x.completed && x.type !== "Warm-up"),
        ),
    )
  )
    return "Completed";
  if (!planned(j.calendar, key)) return "Rest";
  return key < today ? "Missed" : key === today ? "Today" : "Upcoming";
}
export function snapshot(r?: Routine) {
  return r ? { id: r.id, name: r.name } : null;
}
export function setWeekly(
  c: Calendar,
  today: string,
  day: number,
  r?: Routine,
) {
  c.rules = c.rules.filter(
    (rule) => rule.from !== today || rule.weekday !== day,
  );
  c.rules.push({ from: today, weekday: day, plan: snapshot(r) });
}
export function override(c: Calendar, today: string, key: string, r?: Routine) {
  if (key < today) throw Error("Past days cannot be changed.");
  c.overrides[key] = snapshot(r);
}
export function move(c: Calendar, today: string, from: string, to: string) {
  const plan = planned(c, from);
  if (!plan || from < today || to < today || from === to)
    throw Error("Choose another date from today onward.");
  c.overrides[to] = plan;
  c.overrides[from] = null;
}
