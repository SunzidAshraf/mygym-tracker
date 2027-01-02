import { Fragment } from "react";
import { Steps, available } from "./StepsPanel";
import { StrengthWidget } from "./StrengthPanel";
import { homeOrder } from "./extras";
import { JournalWidgets } from "./Journals";
import { visible, type JournalPage } from "./extras";
import { Logo, DumbbellArt } from "./Brand";
import { useState, useEffect, useMemo } from "react";
import { journalRecords } from "./Metrics";
import { scheduledStreak } from "./stats";
import { Timeline } from "./Metrics";
import { backupDue } from "./calculations";
import {
  Utensils,
  House,
  CalendarDays,
  Dumbbell,
  History,
  ChartNoAxesCombined,
  Settings,
  SlidersHorizontal,
  BookOpen,
  ArrowRight,
  Check,
  ChevronRight,
  Trophy,
} from "lucide-react";
import { activity, periodStart } from "./dashboard";
import { dayState, localDate, offset, planned, days, dateOf } from "./calendar";
import type { Journal, Store } from "./data";
import { start, workoutMs } from "./session";

export const tabs = [
  "home",
  "schedule",
  "workout",
  "history",
  "progress",
  "nutrition",
] as const;
export type Tab = (typeof tabs)[number];
export function Bottom({
  data,
  screen,
  go,
}: {
  data: Journal;
  screen: string;
  go: (tab: Tab) => void;
}) {
  return (
    <nav aria-label="Main" className="bottom">
      <Logo />
      {tabs.map((tab, i) => {
        if (tab !== "home" && tab !== "workout" && !visible(data, tab))
          return null;
        const Icon = [
          House,
          CalendarDays,
          Dumbbell,
          History,
          ChartNoAxesCombined,
          Utensils,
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
  customize,
  data,
  store,
  go,
  settings,
}: {
  data: Journal;
  store: Store;
  go: (page: Tab | "library" | JournalPage) => void;
  settings: () => void;
  customize: () => void;
}) {
  const today = useToday();
  const week = periodStart("Week", today);
  const plan = planned(data.calendar, today);
  const rows = useMemo(
    () => activity(data.history, "All", today),
    [data.history, today],
  );
  const outdoorDays = new Set(
    rows.filter((r) => r.session.outdoor).map((r) => r.day),
  );
  const gym = rows.filter((r) => !r.session.outdoor);
  const run = scheduledStreak(data, new Set(gym.map((r) => r.day)), today);
  const latest = useMemo(
    () =>
      visible(data, "records")
        ? journalRecords(data.history).timeline.slice(0, 3)
        : [],
    [data.history, data.hidden],
  );
  const [now, refresh] = useState(Date.now);
  useEffect(() => {
    function check() {
      refresh(Date.now());
    }
    const timer = setInterval(check, 60000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  const due = backupDue(
    Date.parse(data.created),
    data.lastBackup ? Date.parse(data.lastBackup) : null,
    now,
  );
  const month = new Set(
    gym.filter((r) => r.day.startsWith(today.slice(0, 7))).map((r) => r.day),
  );
  const last = rows.at(-1);
  const completed = dayState(data, today, today) === "Completed";
  const routine = data.routines.find((r) => r.id === plan?.id && !r.archived);
  const [starting, lock] = useState(false);
  const [error, report] = useState("");
  const quickStart = routine && !completed && !data.active;
  async function launch() {
    if (!quickStart) {
      go("workout");
      return;
    }
    lock(true);
    try {
      await store.beginWorkout(start(data, routine));
      go("workout");
    } catch (e) {
      report(String(e));
      lock(false);
    }
  }
  return (
    <>
      <header className="brand">
        <div>
          <Logo />
          <h2>Home</h2>
        </div>
        <button aria-label="Customize Home" onClick={customize}>
          <SlidersHorizontal />
        </button>
        <button aria-label="Library" onClick={() => go("library")}>
          <BookOpen />
        </button>
        <button aria-label="Settings" onClick={settings}>
          <Settings />
        </button>
      </header>
      {due && (
        <button className="row" onClick={settings}>
          <span>
            Backup due<em>Keep a fresh JSON copy of your journal.</em>
          </span>
          <ChevronRight />
        </button>
      )}
      <div
        className="dashboard"
        data-summary={
          Number(visible(data, "week")) + Number(visible(data, "stats"))
        }
      >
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
          <DumbbellArt />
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
          <button className="primary" disabled={starting} onClick={launch}>
            {data.active
              ? "Resume workout"
              : quickStart
                ? "Start today’s routine"
                : "Start workout"}
            <ArrowRight />
          </button>
          {error && <p role="alert">{error}</p>}
        </section>
        {available(data) && visible(data, "stepCard") && (
          <Steps data={data} store={store} today={today} compact />
        )}
        {(data.layout ?? homeOrder).map((card) => (
          <Fragment key={card}>
            {card === "week" && visible(data, "week") && (
              <div className="panel weekCard">
                <div className="heading">
                  <h3>This week</h3>
                  <em>
                    Streak · {run} {run === 1 ? "day" : "days"}
                  </em>
                  <button
                    aria-label="Open calendar"
                    onClick={() => go("schedule")}
                  >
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
                        aria-label={
                          day +
                          " " +
                          state +
                          (outdoorDays.has(key) ? " · Activity logged" : "")
                        }
                        data-sport={outdoorDays.has(key) || undefined}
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
            )}
            {card === "stats" && visible(data, "stats") && (
              <div className="stats">
                <section className="panel">
                  <small>TOTAL WORKOUTS</small>
                  <h2>{rows.length}</h2>
                </section>
                <section className="panel">
                  <small>
                    GYM DAYS ·{" "}
                    {dateOf(today)
                      .toLocaleDateString("en", { month: "short" })
                      .toUpperCase()}
                  </small>
                  <h2>{month.size}</h2>
                </section>
              </div>
            )}
            {card === "recent" && visible(data, "recent") && (
              <>
                <button
                  className="row lastWorkout"
                  onClick={() => go("history")}
                >
                  <b>
                    <History />
                  </b>
                  <span>
                    {last ? last.session.name : "Workout history"}
                    <em>
                      {last
                        ? (last.session.outdoor
                            ? "Last activity · "
                            : "Last workout · ") +
                          dateOf(last.day).toLocaleDateString()
                        : "Finished sessions appear here"}
                    </em>
                  </span>
                  <ChevronRight />
                </button>
                <section className="panel recentWorkouts">
                  <div className="heading">
                    <h3>
                      <History size={18} /> Recent sessions
                    </h3>
                    <button
                      aria-label="Open history"
                      onClick={() => go("history")}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                  {!rows.length && <p>Finished sessions appear here.</p>}
                  {rows
                    .slice(-3)
                    .reverse()
                    .map(({ day, session }) => (
                      <div className="record" key={session.id}>
                        <div>
                          {session.name}
                          <em>
                            {session.outdoor ? "Activity" : "Workout"} ·{" "}
                            {Math.round(
                              workoutMs(session, session.ended!) / 60000,
                            )}{" "}
                            min
                          </em>
                        </div>
                        <time dateTime={day}>
                          {dateOf(day).toLocaleDateString("en", {
                            day: "numeric",
                            month: "short",
                            year: "2-digit",
                          })}
                        </time>
                      </div>
                    ))}
                </section>
              </>
            )}
            {card === "records" && visible(data, "strengthWidget") && (
              <StrengthWidget data={data} today={today} />
            )}
            {card === "records" && visible(data, "records") && (
              <div className="panel latest">
                <h3>
                  <Trophy size={18} /> Latest PRs
                </h3>
                {latest.length ? (
                  <Timeline events={latest} />
                ) : (
                  <p>
                    {rows.length
                      ? "First results set your baselines. Improvements appear here."
                      : "Your first workout will set a baseline."}
                  </p>
                )}
              </div>
            )}
            {card === "journals" && <JournalWidgets data={data} go={go} />}
          </Fragment>
        ))}
      </div>
    </>
  );
}
