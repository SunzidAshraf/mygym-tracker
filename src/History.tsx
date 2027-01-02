import { visible } from "./extras";
import { useState, useEffect, useMemo } from "react";
import { ArrowLeft, ChevronRight, Trash2 } from "lucide-react";
import type { Journal, Store } from "./data";
import { localDate } from "./calendar";
import { loadText } from "./units";
import {
  repeatWorkout,
  makeTemplate,
  workoutMs,
  timeLabel,
  describe,
  newBlock,
  type Session,
} from "./session";
import { SetRows } from "./SetRows";
import { ActivityLog } from "./ActivityLog";
import { SessionMetrics } from "./Metrics";

type Props = {
  data: Journal;
  store: Store;
  back: () => void;
  resume: () => void;
  guard: (value: boolean) => void;
};
const formatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});
const date = (s: Session) => formatter.format(s.started);
const batch = 36;
export function History({ data, store, back, guard, resume }: Props) {
  const [bin, setBin] = useState(false);
  const [copy, repeat] = useState<Session>();
  const [notice, tell] = useState("");
  const [filter, search] = useState("");
  const [selected, select] = useState("");
  const [compare, toggle] = useState(false);
  const [draft, edit] = useState<{ base: Journal; s: Session }>();
  useEffect(() => {
    guard(Boolean(draft || copy));
    return () => guard(false);
  }, [!!draft, !!copy, guard]);
  const [error, report] = useState("");
  const [busy, lock] = useState(false);
  const [limit, show] = useState(batch);
  const list = useMemo(
    () => [...data.history].sort((a, b) => b.started - a.started),
    [data.history],
  );
  const rows = useMemo(
    () =>
      filter
        ? list.filter((s) => localDate(new Date(s.started)) === filter)
        : list,
    [list, filter],
  );
  const index = list.findIndex((s) => s.id === selected);
  const current = draft?.s ?? list[index];
  const previous = list[index + 1];
  function change(fn: (s: Session) => void) {
    if (!draft) return;
    const next = structuredClone(draft.s);
    fn(next);
    edit({ ...draft, s: next });
  }
  function leave() {
    if (draft) {
      if (confirm("Discard unsaved edits?")) edit(undefined);
    } else if (current) {
      select("");
      toggle(false);
    } else back();
    report("");
  }
  async function save(deleting = false) {
    if (
      deleting &&
      !confirm(
        "Move " +
          current.name +
          " from " +
          date(current) +
          (visible(data, "bin")
            ? " to the recycle bin? You can restore it from History."
            : " to the recycle bin? Turn on Recycle bin in Settings to restore it."),
      )
    )
      return;
    const base = draft?.base ?? data;
    const history = base.history.filter((s) => s.id !== current.id);
    if (!deleting) {
      if (
        !current.name.trim() ||
        !current.blocks.some((b) => b.sets.some((x) => x.completed))
      ) {
        report("Enter a name and complete at least one set.");
        return;
      }
      history.push({
        ...current,
        name: current.name.trim(),
        revision: crypto.randomUUID(),
      });
      history.sort((a, b) => b.started - a.started);
    }
    lock(true);
    try {
      await store.save(base, {
        ...base,
        history,
        trash: deleting ? [current, ...base.trash] : base.trash,
      });
      edit(undefined);
      report("");
      if (deleting) {
        select("");
        toggle(false);
      }
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  async function recover(s: Session, purge = false) {
    if (
      purge &&
      !confirm(
        "Permanently delete " +
          s.name +
          " from " +
          date(s) +
          "? This cannot be undone.",
      )
    )
      return;
    lock(true);
    report("");
    try {
      await store.save(data, {
        ...data,
        trash: data.trash.filter((x) => x.id !== s.id),
        history: purge
          ? data.history
          : [s, ...data.history].sort((a, b) => b.started - a.started),
      });
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  async function reuse(template = false) {
    if (current.outdoor) {
      repeat(current);
      return;
    }
    report("");
    tell("");
    lock(true);
    try {
      if (template) {
        const name = prompt(
          "Routine name · includes exercises and set rows, without session notes or superset links",
          current.name,
        );
        if (name === null) return;
        const routine = makeTemplate(data, current, name);
        await store.save(data, {
          ...data,
          routines: [...data.routines, routine],
        });
        tell("Saved " + routine.name + " to Library.");
      } else {
        await store.beginWorkout(repeatWorkout(data, current));
        resume();
      }
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  if (copy)
    return (
      <ActivityLog
        repeat={copy}
        data={data}
        store={store}
        close={(saved) => {
          repeat(undefined);
          if (saved) select("");
        }}
      />
    );
  if (draft?.s.outdoor)
    return (
      <ActivityLog
        original={draft.s}
        store={store}
        data={draft.base}
        close={() => edit(undefined)}
      />
    );
  const available = data.exercises.filter(
    (e) => !e.archived && !current?.blocks.some((b) => b.id === e.id),
  );
  return (
    <>
      <header>
        <button aria-label="Back" disabled={busy} onClick={leave}>
          <ArrowLeft />
        </button>
        <h2>{draft ? "Edit session" : "History"}</h2>
      </header>
      {!current ? (
        <>
          <label>
            Filter by date
            <input
              type="date"
              value={filter}
              onChange={(e) => {
                show(batch);
                search(e.target.value);
              }}
            />
          </label>
          {filter && <button onClick={() => search("")}>Clear date</button>}
          {!rows.length && (
            <p>
              {filter
                ? "No sessions on this date."
                : "Your finished workouts will appear here."}
            </p>
          )}
          {visible(data, "bin") && (
            <details
              className="panel extra"
              open={bin}
              onToggle={(e) => setBin(e.currentTarget.open)}
            >
              <summary>Recycle bin · {data.trash.length}</summary>
              <p>
                Deleted sessions stay here and in JSON backups until permanently
                deleted. They do not count toward records.
              </p>
              {bin &&
                data.trash.map((s) => (
                  <article key={s.id}>
                    <span>
                      {s.name}
                      <em>{date(s)}</em>
                    </span>
                    <button disabled={busy} onClick={() => recover(s)}>
                      Restore
                    </button>
                    <button
                      disabled={busy}
                      aria-label={"Permanently delete " + s.name}
                      onClick={() => recover(s, true)}
                    >
                      <Trash2 />
                    </button>
                  </article>
                ))}
            </details>
          )}
          <div className="cards">
            {rows.slice(0, limit).map((s) => (
              <button
                className="row"
                key={s.id}
                onClick={() => {
                  select(s.id);
                  tell("");
                }}
              >
                <span>
                  {s.name}
                  <em>
                    {s.outdoor ? "Activity · " : ""}
                    {date(s)}
                  </em>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          {rows.length > limit && (
            <button onClick={() => show(limit + batch)}>
              More workouts · {rows.length - limit} remaining
            </button>
          )}
        </>
      ) : (
        <fieldset className="logger" disabled={busy}>
          <small>
            {date(current)} · {timeLabel(workoutMs(current, current.ended!))}
          </small>
          {draft ? (
            <>
              {visible(data, "notes") && (
                <label>
                  Workout notes
                  <textarea
                    maxLength={3000}
                    value={current.notes ?? ""}
                    onChange={(e) => change((s) => (s.notes = e.target.value))}
                  />
                </label>
              )}
              <label>
                Workout name
                <input
                  maxLength={80}
                  value={current.name}
                  onChange={(e) => change((s) => (s.name = e.target.value))}
                />
              </label>
              <label>
                Workout date
                <input
                  type="date"
                  max={localDate()}
                  value={localDate(new Date(current.started))}
                  onChange={(e) => {
                    const key = e.target.value;
                    if (!key || key > localDate()) return;
                    change((s) => {
                      const from = new Date(s.started);
                      const [year, month, day] = key.split("-").map(Number);
                      const after = from.setFullYear(year, month - 1, day);
                      s.ended = s.ended! + after - s.started;
                      s.started = after;
                    });
                  }}
                />
              </label>
            </>
          ) : (
            <>
              <h2>{current.name}</h2>
              {visible(data, "notes") && current.notes && (
                <p className="sessionNotes">{current.notes}</p>
              )}
              {visible(data, "repeat") && (
                <button
                  disabled={!current.outdoor && !!data.active}
                  onClick={() => reuse()}
                >
                  {current.outdoor
                    ? "Repeat activity"
                    : data.active
                      ? "Finish active workout to repeat"
                      : "Repeat workout"}
                </button>
              )}
              {visible(data, "templates") &&
                !current.outdoor &&
                current.blocks.length > 0 && (
                  <button onClick={() => reuse(true)}>Save as routine</button>
                )}
              {notice && <p role="status">{notice}</p>}
              <SessionMetrics session={current} history={data.history} />
              {previous ? (
                <button aria-pressed={compare} onClick={() => toggle(!compare)}>
                  {compare
                    ? "Hide comparison"
                    : "Compare with previous session"}
                </button>
              ) : (
                <p>No earlier session to compare.</p>
              )}
              {compare && previous && (
                <p>
                  Previous · {previous.name} · {date(previous)}
                </p>
              )}
            </>
          )}
          <div className={draft || compare ? "" : "cards"}>
            {current.blocks.map((b, i) => {
              const old = previous?.blocks.find(
                (x) => x.id === b.id && x.kind === b.kind,
              );
              return (
                <section key={b.id} className="block">
                  {b.linked && <small>SUPERSET</small>}
                  <h3>{b.name}</h3>
                  {draft ? (
                    <>
                      <SetRows
                        weightStep={data.weightStep}
                        block={b}
                        previous={old?.sets.filter((x) => x.completed) ?? []}
                        change={(fn) => change((s) => fn(s.blocks[i]))}
                      />
                      <textarea
                        aria-label={b.name + " notes"}
                        value={b.notes}
                        maxLength={3000}
                        onChange={(e) =>
                          change((s) => (s.blocks[i].notes = e.target.value))
                        }
                      />
                      <button
                        onClick={() => {
                          if (confirm("Remove exercise from this session?"))
                            change((s) => {
                              s.blocks.splice(i, 1);
                              if (s.blocks[i]) s.blocks[i].linked = false;
                            });
                        }}
                      >
                        Remove exercise
                      </button>
                    </>
                  ) : (
                    <>
                      <div className={compare && previous ? "compare" : ""}>
                        {[b, ...(compare && previous ? [old] : [])].map(
                          (block, k) => (
                            <div key={k}>
                              {compare && previous && (
                                <em>{k ? "Previous" : "Selected"}</em>
                              )}
                              {block ? (
                                block.sets.map((x) => (
                                  <p key={x.id}>
                                    {x.completed
                                      ? describe(block, x, data.unit)
                                      : "Incomplete · " +
                                        ((block.kind === "Cardio"
                                          ? x.first
                                          : loadText(x, data.unit)) || "–") +
                                        " / " +
                                        (x.second || "–")}
                                    {x.type === "Work" ? "" : " · " + x.type}
                                  </p>
                                ))
                              ) : (
                                <p>Not performed</p>
                              )}
                              {block?.notes && <p>{block.notes}</p>}
                            </div>
                          ),
                        )}
                      </div>
                    </>
                  )}
                </section>
              );
            })}
          </div>
          {draft ? (
            <>
              {!current.outdoor && available.length > 0 && (
                <select
                  aria-label="Add exercise"
                  value=""
                  onChange={(e) =>
                    change((s) =>
                      s.blocks.push(
                        newBlock(
                          available.find((x) => x.id === e.target.value)!,
                          [],
                        ),
                      ),
                    )
                  }
                >
                  <option value="" disabled>
                    Add exercise
                  </option>
                  {available.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              )}
              <button className="primary" onClick={() => save()}>
                Save changes
              </button>
            </>
          ) : (
            <>
              {compare &&
                previous &&
                previous.blocks
                  .filter(
                    (b) =>
                      !current.blocks.some(
                        (x) => x.id === b.id && x.kind === b.kind,
                      ),
                  )
                  .map((b) => (
                    <section className="block" key={b.id}>
                      <em>Previous only</em>
                      <h3>{b.name}</h3>
                      {b.sets
                        .filter((x) => x.completed)
                        .map((x) => (
                          <p key={x.id}>{describe(b, x, data.unit)}</p>
                        ))}
                    </section>
                  ))}
              <button
                onClick={() => {
                  toggle(false);
                  edit({ base: data, s: current });
                }}
              >
                {current.outdoor ? "Edit activity" : "Edit workout"}
              </button>
              <button onClick={() => save(true)}>
                <Trash2 />
                {current.outdoor ? "Delete activity" : "Delete workout"}
              </button>
            </>
          )}
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
