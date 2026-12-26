import { Editor } from "./Editor";
import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, ArrowLeft } from "lucide-react";
import {
  days,
  localDate,
  offset,
  weekday,
  planned,
  template,
  dayState,
  dateOf,
  setWeekly,
  override,
  move,
} from "./calendar";
import type { Journal, Store } from "./data";

type Props = {
  creating: boolean;
  create: (v: boolean) => void;
  data: Journal;
  store: Store;
  back: () => void;
};
export function Schedule({ creating, create, data, store, back }: Props) {
  const [custom, setCustom] = useState<{ base: Journal; id: string }>();
  const [today, refresh] = useState(localDate);
  const [week, setWeek] = useState(offset(today, -weekday(today)));
  const [editing, toggle] = useState(false);
  const [key, select] = useState("");
  const [to, destination] = useState("");
  const [message, report] = useState("");
  const [busy, lock] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => refresh(localDate()), 10000);
    return () => clearInterval(timer);
  }, []);
  async function save(change: (c: Journal["calendar"]) => void) {
    lock(true);
    try {
      if (today !== localDate()) {
        refresh(localDate());
        throw Error("The date changed. Check the day and try again.");
      }
      const calendar = structuredClone(data.calendar);
      change(calendar);
      await store.save(data, { ...data, calendar });
      report("Saved");
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  function options(id?: string) {
    return (
      <>
        <option value="">Rest</option>
        {data.routines
          .filter((r) => !r.archived || r.id === id)
          .map((r) => (
            <option key={r.id} value={r.id} disabled={r.archived}>
              {r.name}
              {r.archived ? " (archived)" : ""}
            </option>
          ))}
      </>
    );
  }
  const c = data.calendar;
  const current = key ? planned(c, key) : null;
  const format = (date: string) =>
    dateOf(date).toLocaleDateString("en", { month: "short", day: "numeric" });
  function clear() {
    select("");
    destination("");
    report("");
  }
  if (creating && custom)
    return (
      <Editor
        base={custom.base}
        store={store}
        done={() => create(false)}
        item={{ name: "", id: custom.id, archived: false, items: [] }}
      />
    );
  return (
    <>
      <header>
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>Schedule</h2>
      </header>
      <button
        onClick={() => {
          setCustom({ base: data, id: crypto.randomUUID() });
          create(true);
          window.scrollTo(0, 0);
        }}
      >
        + Create routine
      </button>
      <nav>
        {["Calendar", "Weekly template"].map((label, i) => (
          <button
            key={label}
            className={editing === !!i ? "active" : ""}
            onClick={() => {
              clear();
              toggle(!!i);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      <fieldset className="logger" disabled={busy}>
        {editing ? (
          <>
            <p>Changes apply from today. Single-date plans take priority.</p>
            <div className="cards template">
              {days.map((day, i) => {
                const plan = template(c, today, i);
                return (
                  <label className="weekday" key={day}>
                    {day}
                    <select
                      value={plan?.id ?? ""}
                      onChange={(e) =>
                        save((d) =>
                          setWeekly(
                            d,
                            today,
                            i,
                            data.routines.find((r) => r.id === e.target.value),
                          ),
                        )
                      }
                    >
                      {options(plan?.id)}
                    </select>
                  </label>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <article>
              <button
                aria-label="Previous week"
                onClick={() => {
                  clear();
                  setWeek(offset(week, -7));
                }}
              >
                <ChevronLeft />
              </button>
              <span style={{ textAlign: "center" }}>
                {format(week)} – {format(offset(week, 6))} · {week.slice(0, 4)}
              </span>
              <button
                aria-label="Next week"
                onClick={() => {
                  clear();
                  setWeek(offset(week, 7));
                }}
              >
                <ChevronRight />
              </button>
            </article>
            <div className="cards calendarDays">
              {days.map((day, i) => {
                const date = offset(week, i);
                const plan = planned(c, date);
                const state = dayState(data, date, today);
                const routine =
                  date >= today
                    ? data.routines.find((r) => r.id === plan?.id)
                    : undefined;
                return (
                  <div key={date}>
                    <button
                      className={"row day " + state}
                      disabled={date < today}
                      aria-expanded={date === key}
                      onClick={() => {
                        clear();
                        if (key !== date) select(date);
                      }}
                    >
                      <b>
                        {day.slice(0, 3)} {date.slice(-2)}
                      </b>
                      <span>
                        {routine?.name ?? plan?.name ?? "Rest day"}
                        {routine?.archived ? " (archived)" : ""}
                        <em>
                          {date === today && state !== "Today"
                            ? "Today · "
                            : ""}
                          {state}
                          {Object.hasOwn(c.overrides, date)
                            ? " · Override"
                            : ""}
                        </em>
                      </span>
                      {date >= today && <ChevronRight />}
                    </button>
                    {date === key && date >= today && (
                      <section className="block">
                        <label>
                          Only on {format(key)}
                          <select
                            value={current?.id ?? ""}
                            onChange={(e) =>
                              save((d) =>
                                override(
                                  d,
                                  today,
                                  key,
                                  data.routines.find(
                                    (r) => r.id === e.target.value,
                                  ),
                                ),
                              )
                            }
                          >
                            {options(current?.id)}
                          </select>
                        </label>
                        {Object.hasOwn(c.overrides, key) && (
                          <button
                            onClick={() =>
                              save((d) => {
                                delete d.overrides[key];
                              })
                            }
                          >
                            Use weekly template
                          </button>
                        )}
                        {current && (
                          <>
                            <label>
                              Move to
                              <input
                                type="date"
                                min={today}
                                value={to}
                                onChange={(e) => destination(e.target.value)}
                              />
                            </label>
                            <button
                              disabled={!to || to < today || to === key}
                              onClick={() => {
                                const other = planned(c, to);
                                if (
                                  other &&
                                  !confirm(
                                    "Replace " +
                                      other.name +
                                      " on " +
                                      format(to) +
                                      "?",
                                  )
                                )
                                  return;
                                save((d) => move(d, today, key, to));
                              }}
                            >
                              Move workout
                            </button>
                          </>
                        )}
                      </section>
                    )}
                  </div>
                );
              })}
            </div>
            <button
              onClick={() => {
                clear();
                setWeek(offset(today, -weekday(today)));
              }}
            >
              This week
            </button>
          </>
        )}
      </fieldset>
      <p role="status">{message}</p>
    </>
  );
}
