import { available } from "./StepsPanel";
import { Grip } from "./Drag";
import { ArrowUp, ArrowDown } from "lucide-react";
import { homeOrder, journalOrder } from "./extras";
import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Footprints,
  Trophy,
  Droplet,
  Plus,
  Trash2,
} from "lucide-react";
import { dateOf, localDate } from "./calendar";
import type { Journal, Store } from "./data";
import {
  visible,
  type Feature,
  labels,
  reminder,
  activityList,
  pace,
  runs,
  isRun,
  type JournalPage,
} from "./extras";
import { ActivityLog } from "./ActivityLog";
import type { Session } from "./session";
import { sports } from "./outdoors";

type Props = { data: Journal; store: Store };
const format = (date: string) =>
  dateOf(date).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const journalKeys = ["runs", "sports", "blood"] as const;
export function JournalWidgets({
  data,
  go,
}: {
  data: Journal;
  go: (page: JournalPage) => void;
}) {
  const items = (data.journalOrder ?? journalKeys).filter((key) =>
    visible(data, key),
  );
  if (!items.length) return null;
  function summary(key: JournalPage) {
    if (key === "blood") {
      const last = [...data.donations].sort().at(-1);
      return last
        ? "Last donation · " + format(last)
        : "Track your donation dates";
    }
    const last = activityList(data, key === "runs")[0];
    if (!last)
      return key === "runs"
        ? "Track distance and pace"
        : "Log a match or activity";
    const x = last.blocks[0].sets[0];
    const rate = key === "runs" ? pace(x.first, x.second) : "";
    return [
      last.name,
      new Date(last.started).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      }),
      rate,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return (
    <section className="journalWidgets panel" aria-label="My journals">
      {items.map((key) => {
        const Icon =
          key === "runs" ? Footprints : key === "sports" ? Trophy : Droplet;
        return (
          <button
            key={key}
            className="row"
            aria-label={labels[key]}
            onClick={() => go(key)}
          >
            <b>
              <Icon />
            </b>
            <span>
              {labels[key]}
              <em>{summary(key)}</em>
            </span>
            <ChevronRight />
          </button>
        );
      })}
    </section>
  );
}

const groups = [
  ["Home widgets", journalKeys],
  ["Home overview", ["week", "stats", "recent", "records", "arrange"]],
  ["Personal records", ["myRecords", "levels", "calculator", "strengthWidget"]],
  ["Walking", ["steps", "stepCard"]],
  ["Progress tools", ["heatmap", "analytics", "reports"]],
  ["Workout", ["tools", "focus", "notes", "replace", "drag"]],
  ["Exercises", ["favorites", "search", "exerciseRest"]],
  ["History", ["bin", "repeat", "templates"]],
  ["Navigation shortcuts", ["schedule", "history", "progress", "nutrition"]],
] as const;

function Layout({ data, store }: Props) {
  const [busy, set] = useState(false),
    [error, report] = useState("");
  async function save(patch: Partial<Journal>) {
    set(true);
    report("");
    try {
      await store.save(data, { ...data, ...patch });
    } catch (e) {
      report(String(e));
    } finally {
      set(false);
    }
  }
  function list<T extends (typeof homeOrder)[number] | JournalPage>(
    items: readonly T[],
    submit: (a: T[]) => void,
  ) {
    return (
      <div data-sort-list>
        {items.map((key, i) => {
          const name =
            key === "journals" ? "My journals" : labels[key as Feature];
          const move = (to: number) => {
            if (to === i || busy) return;
            const next = [...items];
            next.splice(i, 1);
            next.splice(to, 0, key);
            submit(next);
          };
          return (
            <div className="orderItem" key={key} data-sort-index={i}>
              <Grip name={name} move={move} />
              <span>{name}</span>
              <button
                disabled={!i || busy}
                aria-label={"Move " + name + " up"}
                onClick={() => move(i - 1)}
              >
                <ArrowUp />
              </button>
              <button
                disabled={i === items.length - 1 || busy}
                aria-label={"Move " + name + " down"}
                onClick={() => move(i + 1)}
              >
                <ArrowDown />
              </button>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <details className="panel extra">
      <summary>Arrange Home</summary>
      <p>
        Drag a handle or tap the arrows. Today stays first. Hidden cards keep
        their positions.
      </p>
      <h3>Dashboard</h3>
      {list(data.layout ?? homeOrder, (layout) => save({ layout }))}
      <h3>My journals</h3>
      {list(data.journalOrder ?? journalOrder, (journalOrder) =>
        save({ journalOrder }),
      )}
      <button
        disabled={busy}
        onClick={() => save({ layout: undefined, journalOrder: undefined })}
      >
        Reset order
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
export function FeatureSettings({
  data,
  store,
  back,
}: Props & { back: () => void }) {
  const [error, report] = useState("");
  const [saving, setSaving] = useState<Partial<Record<Feature, boolean>>>({});
  function settle(done: (key: Feature, show?: boolean) => boolean) {
    setSaving((previous) =>
      Object.fromEntries(
        Object.entries(previous).filter(
          ([k, show]) => !done(k as Feature, show),
        ),
      ),
    );
  }
  // Hold the new position until the saved journal shows it, so a switch never jumps back.
  useEffect(() => settle((key, show) => visible(data, key) === show), [data]);
  async function toggle(key: Feature, show: boolean) {
    report("");
    setSaving((previous) => ({ ...previous, [key]: show }));
    try {
      await store.setVisible(key, show);
    } catch {
      report("Could not save " + labels[key] + ". Try again.");
      settle((k) => k === key);
    }
  }
  return (
    <div className="featureSettings">
      <header>
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <h2>Show or hide sections</h2>
          <p>Changes save automatically. Hidden sections keep their data.</p>
        </div>
      </header>
      {error && <p role="alert">{error}</p>}
      {visible(data, "arrange") && <Layout data={data} store={store} />}
      {available(data) && (
        <p>Hiding steps does not stop tracking. Use Settings to stop it.</p>
      )}
      {groups
        .filter(([title]) => title !== "Walking" || available(data))
        .map(([heading, keys]) => (
          <section key={heading}>
            <h3>{heading}</h3>
            <div className="panel">
              {keys.map((key) => {
                const enabled = saving[key] ?? visible(data, key);
                return (
                  <button
                    key={key}
                    role="switch"
                    aria-checked={enabled}
                    disabled={saving[key] !== undefined}
                    onClick={() => toggle(key, !enabled)}
                  >
                    {labels[key]}
                    <span aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      <p>
        Home and Workout always stay in navigation. Hiding a shortcut keeps the
        section available from linked widgets.
      </p>
    </div>
  );
}

export function Journals({
  page,
  data,
  store,
  back,
  guard,
}: Props & {
  page: JournalPage;
  back: () => void;
  guard: (on: boolean) => void;
}) {
  const [entry, edit] = useState<{ original?: Session; base: Journal }>();
  const [filter, select] = useState("");
  const [message, status] = useState("");
  const running = page === "runs";
  const sessions = page === "blood" ? [] : activityList(data, running);
  const list = sessions.filter((s) => !filter || filter === s.name);
  const [limit, show] = useState(15);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [entry]);
  const open = (value?: Session | "new") => {
    guard(!!value);
    edit(
      value
        ? { base: data, original: value === "new" ? undefined : value }
        : undefined,
    );
  };
  if (entry)
    return (
      <ActivityLog
        data={entry.base}
        store={store}
        running={running}
        initial={filter || undefined}
        original={entry.original}
        close={(name) => {
          open();
          if (name) {
            select(filter ? name : "");
            status(name + " saved to History.");
          }
        }}
      />
    );
  return (
    <div className="journals">
      <header>
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <small>JOURNAL</small>
          <h2>{labels[page]}</h2>
        </div>
      </header>
      {page === "blood" ? (
        <Donations store={store} data={data} />
      ) : (
        <>
          <label>
            {running ? "Run type" : "Sport"}
            <select
              value={filter}
              onChange={(e) => {
                select(e.target.value);
                show(15);
                status("");
              }}
            >
              <option value="">
                {running ? "All runs" : "All activities"}
              </option>
              {[
                ...new Set([
                  ...(running ? runs : sports.filter((n) => !isRun(n))),
                  ...sessions.map((s) => s.name),
                ]),
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {list[0] && (
            <section className="today journalHero">
              <small>LAST {list[0].name.toUpperCase()}</small>
              <h2>{format(localDate(new Date(list[0].started)))}</h2>
              <ActivityDetail session={list[0]} />
            </section>
          )}
          <button className="primary" onClick={() => open("new")}>
            <Plus />
            {running ? "Log run" : "Log activity"}
          </button>
          {message && <p role="status">{message}</p>}
          <h3>History · {list.length}</h3>
          {!list.length && (
            <p>
              {running
                ? "Log a run with distance and time to see your pace per kilometre."
                : "Log a match or activity to see your last session here."}
            </p>
          )}
          {list.slice(0, limit).map((s) => (
            <button className="row" key={s.id} onClick={() => open(s)}>
              <span>
                {s.name}
                <em>
                  {new Date(s.started).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </em>
                <ActivityDetail session={s} />
              </span>
              <ChevronRight />
            </button>
          ))}
          {list.length > limit && (
            <button onClick={() => show(limit + 15)}>Show more</button>
          )}
        </>
      )}
    </div>
  );
}
function ActivityDetail({ session }: { session: Session }) {
  const x = session.blocks[0].sets[0];
  const rate = isRun(session.name) ? pace(x.first, x.second) : "";
  return (
    <em className="activityDetail">
      {x.first} min{x.second && " · " + x.second + " km"}
      {rate && <i> · {rate}</i>}
    </em>
  );
}
function Donations({ data, store }: Props) {
  const [value, set] = useState("");
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const dates = [...data.donations].sort().reverse();
  const today = localDate();
  const next = dates.length ? reminder(dates[0]) : "";
  async function save(donations: string[]) {
    lock(true);
    try {
      await store.save(data, { ...data, donations });
      set("");
      report("");
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset className="logger" disabled={busy}>
      <section className="today journalHero">
        <small>LAST DONATION</small>
        <h2>{dates.length ? format(dates[0]) : "No dates yet"}</h2>
        {next && (
          <div className="milestone">
            {next <= today ? "Four months reached" : "Four-month reminder"} ·{" "}
            {format(next)}
          </div>
        )}
      </section>
      <p>
        Four months is a personal reminder. Only your local blood service can
        confirm eligibility, including age, consent and health requirements.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (dates.includes(value)) {
            report("This date is already saved.");
            return;
          }
          if (value && value <= today) void save([...dates, value]);
        }}
      >
        <label>
          Donation date
          <input
            required
            type="date"
            min="1900-01-01"
            max={today}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <button className="primary">
          <Plus />
          Save donation
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <h3>History · {dates.length}</h3>
      {dates.map((date) => (
        <article className="panel" key={date}>
          <Droplet />
          <span>{format(date)}</span>
          <button
            aria-label={"Delete donation " + date}
            onClick={() => {
              if (confirm("Delete donation on " + format(date) + "?"))
                void save(dates.filter((d) => d !== date));
            }}
          >
            <Trash2 />
          </button>
        </article>
      ))}
    </fieldset>
  );
}
