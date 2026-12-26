import type { Journal } from "./data";
import { dateOf, localDate } from "./calendar";

export const features = [
  "runs",
  "sports",
  "blood",
  "tools",
  "focus",
  "records",
  "recent",
] as const;
export type Feature = (typeof features)[number];
export type JournalPage = "runs" | "sports" | "blood";
export const labels: Record<Feature, string> = {
  runs: "Running & marathons",
  sports: "Sports & activities",
  blood: "Blood donation",
  tools: "Workout tools",
  focus: "Focus button",
  records: "Latest PRs on Home",
  recent: "Recent sessions on Home",
};
export function visible(data: Journal, key: Feature, today = localDate()) {
  const until = data.hidden[key];
  return until === undefined || (until !== null && today >= until);
}
export function reminder(last: string) {
  const d = dateOf(last);
  const day = d.getDate();
  d.setMonth(d.getMonth() + 5, 0);
  d.setDate(Math.min(day, d.getDate()));
  return localDate(d);
}
export const runs = ["Running", "Marathon", "Half marathon", "Trail running"];
export function isRun(name: string) {
  return runs.some((run) => run.toLowerCase() === name.toLowerCase());
}
export function pace(minutes: string, distance: string) {
  const min = Number(minutes.replace(",", "."));
  const km = Number(distance.replace(",", "."));
  if (!(min > 0 && km > 0 && Number.isFinite(min / km))) return "";
  const seconds = Math.round((60 * min) / km);
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(seconds % 60).padStart(2, "0") +
    " /km"
  );
}
export function activityList(data: Journal, running: boolean) {
  return data.history
    .filter((s) => s.outdoor && isRun(s.name) === running)
    .sort((a, b) => b.started - a.started);
}
