import { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  Footprints,
  Trophy,
  Droplet,
  Plus,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import { dateOf, localDate, offset } from "./calendar";
import type { Journal, Store } from "./data";
import {
  visible,
  features,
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
export function MoreMenu({
  data,
  go,
  today,
}: {
  data: Journal;
  go: (page: JournalPage) => void;
  today: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const items = (["runs", "sports", "blood"] as const).filter((k) =>
    visible(data, k, today),
  );
  if (!items.length) return null;
  return (
    <>
      <button
        aria-label="More journals"
        aria-haspopup="dialog"
        onClick={() => ref.current?.showModal()}
      >
        <Menu />
      </button>
      <dialog
        className="timerDialog journalMenu"
        ref={ref}
        aria-label="More journals"
      >
        <header>
          <div>
            <h3>More journals</h3>
          </div>
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </header>
        {items.map((k) => {
          const Icon =
            k === "blood" ? Droplet : k === "runs" ? Footprints : Trophy;
          return (
            <button
              className="row"
              key={k}
              onClick={() => {
                ref.current?.close();
                go(k);
              }}
            >
              <b>
                <Icon />
              </b>
              <span>{labels[k]}</span>
              <ChevronRight />
            </button>
          );
        })}
        <em>Customize in Settings → Show & hide</em>
      </dialog>
    </>
  );
}

export function FeatureSettings({ data, store }: Props) {
  const [error, report] = useState("");
  const [busy, lock] = useState(false);
  const today = localDate();
  return (
    <details className="panel featureSettings">
      <summary>
        <SlidersHorizontal />
        Show & hide
        <ChevronDown />
      </summary>
      <p>
        Hiding a shortcut keeps its data. Activities remain in History and
        Progress.
      </p>
      {features.map((key) => (
        <label key={key}>
          {labels[key]}
          <select
            disabled={busy}
            value={
              visible(data, key, today) ? "show" : (data.hidden[key] ?? "hide")
            }
            onChange={async (e) => {
              const hidden = { ...data.hidden };
              const value = e.target.value;
              if (value === "show") delete hidden[key];
              else hidden[key] = value === "hide" ? null : value;
              lock(true);
              try {
                await store.save(data, { ...data, hidden });
                report("");
              } catch (e) {
                report(String(e));
              } finally {
                lock(false);
              }
            }}
          >
            <option value="show">Show</option>
            <option value="hide">Hide</option>
            {[
              ...new Set([
                offset(today, 1),
                offset(today, 7),
                data.hidden[key],
              ]),
            ].map((d) =>
              d && d > today ? (
                <option value={d} key={d}>
                  Hide until {format(d)}
                </option>
              ) : null,
            )}
          </select>
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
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
