import { useState, useEffect } from "react";
import {
  House,
  CalendarDays,
  Dumbbell,
  History,
  ChartNoAxesCombined,
  Settings,
  BookOpen,
  ArrowRight,
  Check,
  ChevronRight,
  Trophy,
} from "lucide-react";
import { activity, periodStart } from "./dashboard";
import { dayState, localDate, offset, planned, days, dateOf } from "./calendar";
import type { Journal } from "./data";

export const tabs = [
  "home",
  "schedule",
  "workout",
  "history",
  "progress",
] as const;
export type Tab = (typeof tabs)[number];
export function Bottom({
  screen,
  go,
}: {
  screen: string;
  go: (tab: Tab) => void;
}) {
  return (
    <nav aria-label="Main" className="bottom">
      {tabs.map((tab, i) => {
        const Icon = [
          House,
          CalendarDays,
          Dumbbell,
          History,
          ChartNoAxesCombined,
        ][i];
        return (
          <button
            key={tab}
            aria-current={tab === screen ? "page" : undefined}
            onClick={() => go(tab)}
          >
            <Icon />
            {tab[0].toUpperCase() + tab.slice(1)}
          </button>
        );
      })}
    </nav>
  );
}
export function useToday() {
  const [day, set] = useState(localDate);
  useEffect(() => {
    const refresh = () => set(localDate());
    const id = setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return day;
}
export function Home({
  data,
  go,
  settings,
}: {
  data: Journal;
  go: (page: Tab | "library") => void;
  settings: () => void;
}) {
  const today = useToday();
  const week = periodStart("Week", today);
  const plan = planned(data.calendar, today);
  const rows = activity(data.history, "All", today);
  const month = new Set(
    rows.filter((r) => r.day.startsWith(today.slice(0, 7))).map((r) => r.day),
  );
  const last = rows.at(-1);
  const completed = dayState(data, today, today) === "Completed";
  const routine = data.routines.find((r) => r.id === plan?.id && !r.archived);
  return (
    <>
      <header className="brand">
        <div>
          <strong>
            <img width="38" src="./icon-192.png" alt="" />
            MyGym <i>Tracker</i>
          </strong>
        </div>
        <button aria-label="Library" onClick={() => go("library")}>
          <BookOpen />
        </button>
        <button aria-label="Settings" onClick={settings}>
          <Settings />
        </button>
      </header>
      <section className="today">
        <small>
          {dateOf(today)
            .toLocaleDateString("en", {
              weekday: "long",
              month: "short",
              day: "numeric",
            })
            .toUpperCase()}
        </small>
        <img src="./bell.svg" alt="" />
        <h2>
          {data.active
            ? "In session"
            : completed
              ? "Workout done"
              : plan
                ? "Gym day"
                : "Rest day"}
        </h2>
        <p>
          {data.active?.name ??
            (plan && !routine
              ? "Routine archived"
              : (routine?.name ??
                (completed ? "Extra session" : "No routine planned")))}
        </p>
        <button className="primary" onClick={() => go("workout")}>
          {data.active ? "Resume workout" : "Start workout"}
          <ArrowRight />
        </button>
      </section>
      <div className="panel">
        <div className="heading">
          <h3>This week</h3>
          <button aria-label="Open calendar" onClick={() => go("schedule")}>
            <ChevronRight />
          </button>
        </div>
        <div className="week">
          {days.map((day, i) => {
            const key = offset(week, i),
              state = dayState(data, key, today);
            return (
              <div
                key={day}
                aria-label={day + " " + state}
                className={state + (key === today ? " now" : "")}
              >
                <em>{day.slice(0, 3)}</em>
                <span>
                  {state === "Completed" ? (
                    <Check size={16} />
                  ) : (
                    Number(key.slice(-2))
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="stats">
        <section className="panel">
          <small>TOTAL WORKOUTS</small>
          <h2>{rows.length}</h2>
        </section>
        <section className="panel">
          <small>DAYS THIS MONTH</small>
          <h2>{month.size}</h2>
        </section>
      </div>
      <button className="row" onClick={() => go("history")}>
        <b>
          <History />
        </b>
        <span>
          {last ? last.session.name : "Workout history"}
          <em>
            {last
              ? "Last workout · " + dateOf(last.day).toLocaleDateString()
              : "Finished sessions appear here"}
          </em>
        </span>
        <ChevronRight />
      </button>
      <div className="panel">
        <h3>
          <Trophy size={18} /> Latest PRs
        </h3>
        <p>
          {rows.length
            ? "PR and streak calculations are pending."
            : "Your first workout will set a baseline."}
        </p>
      </div>
    </>
  );
}
