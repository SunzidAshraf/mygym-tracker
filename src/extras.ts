import type { Journal } from "./data";
import { dateOf, localDate } from "./calendar";

export const homeOrder = [
  "week",
  "stats",
  "recent",
  "records",
  "journals",
] as const;
export const journalOrder = ["runs", "sports", "blood"] as const;
export const features = [
  "steps",
  "stepCard",
  "arrange",
  "heatmap",
  "myRecords",
  "levels",
  "calculator",
  "strengthWidget",
  "analytics",
  "reports",
  "favorites",
  "search",
  "replace",
  "exerciseRest",
  "drag",
  "repeat",
  "templates",
  "notes",
  "bin",
  "runs",
  "sports",
  "blood",
  "tools",
  "focus",
  "records",
  "recent",
  "week",
  "stats",
  "schedule",
  "history",
  "progress",
  "nutrition",
] as const;
export type Feature = (typeof features)[number];
export type JournalPage = "runs" | "sports" | "blood";
export const labels: Record<Feature, string> = {
  steps: "Daily steps",
  stepCard: "Steps on Home",
  arrange: "Arrange Home",
  heatmap: "Activity heatmap",
  myRecords: "My Records",
  levels: "Strength Levels",
  calculator: "1RM Calculator",
  strengthWidget: "Strength Levels on Home",
  analytics: "Exercise analytics",
  reports: "Monthly reports",
  favorites: "Favorite exercises",
  search: "Exercise search",
  replace: "Exercise replacement",
  exerciseRest: "Exercise-specific rest",
  drag: "Drag exercises",
  repeat: "Repeat workout",
  templates: "Save as routine",
  notes: "Workout notes",
  bin: "Recycle bin",
  runs: "Running & marathons",
  sports: "Sports & activities",
  blood: "Blood donation",
  tools: "Workout tools",
  focus: "Focus button",
  records: "Latest PRs",
  week: "This week",
  stats: "Workout totals",
  schedule: "Schedule",
  history: "History",
  progress: "Progress",
  nutrition: "Nutrition",
  recent: "Recent sessions",
};
// Every word must appear somewhere, in any order. "barbell chest" finds Bench Press.
export function matches(query: string, ...fields: (string | undefined)[]) {
  const text = fields.join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}
export function visible(data: Journal, key: Feature) {
  if (key === "strengthWidget") return !!data.strengthWidget;
  return !data.hidden[key];
}
// Convert the old date-based choices once, preserving what is currently visible.
export function permanentChoices(
  old: Partial<Record<Feature, string | null>>,
  today = localDate(),
) {
  const hidden: Partial<Record<Feature, true>> = {};
  for (const key of features) {
    const until = old[key];
    if (until === null || (until && until > today)) hidden[key] = true;
  }
  return hidden;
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
