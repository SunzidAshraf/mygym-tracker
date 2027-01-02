import { download } from "./steps";
import { equipment } from "./data";
import { Grip } from "./Drag";
import { matches, visible } from "./extras";
import { WorkoutTools, targetText, useScreenAwake } from "./TrainingTools";
import { removeBlock, undoRemoval, updateBlock } from "./training";
import { Maximize, ChevronLeft, ChevronRight } from "lucide-react";
import { Editor } from "./Editor";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  ChevronDown,
  MoreHorizontal,
  ArrowLeftRight,
  X,
  Pause,
  Play,
  RotateCcw,
  Link2,
} from "lucide-react";
import type { Journal, Store, Routine } from "./data";
import {
  workoutMs,
  timeLabel,
  changeClock,
  type Block,
  type Session,
  start,
  newBlock,
  newSet,
  lastSets,
  describe,
} from "./session";
import { SetRows } from "./SetRows";
import "./workout.css";
import { localDate, planned } from "./calendar";
import { SessionMetrics } from "./Metrics";

type Props = {
  canLeave: { current: () => boolean };
  creating: boolean;
  create: (v: boolean) => void;
  store: Store;
  data: Journal;
  back: () => void;
};
export function Workout({
  canLeave,
  creating,
  create,
  store,
  data,
  back,
  library,
}: Props & { library: () => void }) {
  const plan = planned(data.calendar, localDate());
  const today = data.routines.find((r) => r.id === plan?.id && !r.archived);
  const [custom, setCustom] = useState<{ base: Journal; id: string }>();
  const [waiting, waitFor] = useState<string>();
  useEffect(() => {
    if (waiting && data.active?.revision === waiting) waitFor(undefined);
  }, [data.active, waiting]);
  const [summary, show] = useState<Session>();
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  async function begin(r?: Routine) {
    setBusy(true);
    try {
      await store.beginWorkout(start(data, r));
    } catch (e) {
      report(String(e));
      setBusy(false);
    }
  }
  if (summary) {
    const count = summary.blocks.filter((b) =>
      b.sets.some((x) => x.completed && x.type !== "Warm-up"),
    ).length;
    return (
      <>
        <small>SESSION SAVED</small>
        <h2>{summary.name}</h2>
        {visible(data, "notes") && summary.notes && (
          <p className="sessionNotes">{summary.notes}</p>
        )}
        <p>
          {timeLabel(workoutMs(summary, summary.ended!))} · {count}{" "}
          {count === 1 ? "exercise" : "exercises"}
        </p>
        <SessionMetrics session={summary} history={data.history} />
        {summary.blocks
          .filter((b) => b.notes || b.sets.some((x) => x.completed))
          .map((b) => (
            <section className="block" key={b.id}>
              <h3>{b.name}</h3>
              {b.sets
                .filter((x) => x.completed)
                .map((x) => (
                  <p key={x.id}>
                    {x.type} · {describe(b, x, data.unit)}
                  </p>
                ))}
              {b.notes && <p>{b.notes}</p>}
            </section>
          ))}
        <button className="primary" onClick={back}>
          Done
        </button>
      </>
    );
  }
  if (waiting && data.active?.revision !== waiting)
    return <p>Opening saved workout…</p>;
  if (creating && custom)
    return (
      <Editor
        addToWorkout
        base={custom.base}
        item={{
          name: "",
          id: custom.id,
          archived: false,
          group: "",
          notes: "",
          kind: "Weighted",
        }}
        store={store}
        done={(revision) => {
          waitFor(revision);
          create(false);
        }}
      />
    );
  if (data.active)
    return (
      <Logger
        canLeave={canLeave}
        creating={creating}
        create={(v) => {
          setCustom({ base: data, id: crypto.randomUUID() });
          create(v);
          window.scrollTo(0, 0);
        }}
        key={data.active.id}
        store={store}
        data={data}
        back={back}
        initial={data.active}
        finish={show}
      />
    );
  return (
    <>
      <header>
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>Workout</h2>
      </header>
      <div className="cards workoutStart">
        <div>
          {today && (
            <button
              disabled={busy}
              className="primary"
              onClick={() => begin(today)}
            >
              Start today · {today.name}
            </button>
          )}
          <button
            disabled={busy}
            className={today ? "" : "primary"}
            onClick={() => begin()}
          >
            <Plus />
            Start empty workout
          </button>
          <button onClick={library}>Library</button>
          <WorkoutTools data={data} store={store} />
        </div>
        <section>
          <h3>Choose a routine</h3>
          {data.routines
            .filter((r) => !r.archived)
            .map((r) => (
              <button disabled={busy} key={r.id} onClick={() => begin(r)}>
                {r.name}
              </button>
            ))}
        </section>
      </div>
      {error && <p role="alert">{error}</p>}
    </>
  );
}

// Keep the compact Previous column on every screen. Wide screens also show recent sessions.
function ExerciseHistory({ block, data }: { block: Block; data: Journal }) {
  const { id, kind } = block;
  const recent = useMemo(() => {
    return data.history
      .filter((session) => session.ended !== null)
      .flatMap((session) => {
        const match = session.blocks.find(
          (b) => b.id === id && b.kind === kind,
        );
        const sets = match?.sets.filter((x) => x.completed);
        return sets?.length
          ? [{ started: session.started, id: session.id, sets }]
          : [];
      })
      .sort((a, b) => b.started - a.started)
      .slice(0, 3);
  }, [data.history, id, kind]);
  return (
    <section
      className="exerciseHistory panel"
      aria-label={block.name + " history"}
    >
      <h3>Recent sessions</h3>
      {!recent.length && (
        <p>
          Completed sets for {block.name} will appear here after your first
          session.
        </p>
      )}
      {recent.map((session) => (
        <div key={session.id}>
          <small>
            {new Date(session.started).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </small>
          {session.sets.map((x, i) => (
            <div className="pastSet" key={x.id}>
              <span>
                {x.type === "Work" ? "Set" : x.type} {i + 1}
              </span>
              <span>{describe(block, x, data.unit)}</span>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

function Clock({
  s,
  set,
  control,
}: {
  s: Session;
  set: (t: Session["timer"]) => void;
  control?: (action: "pause" | "start" | "reset", now: number) => void;
}) {
  const restDialog = useRef<HTMLDialogElement>(null);
  const workoutDialog = useRef<HTMLDialogElement>(null);
  const paused = s.stopwatch?.since === null;
  function adjust(action: "pause" | "start" | "reset") {
    if (
      action === "reset" &&
      !confirm(
        "Reset workout time to zero? Your sets and rest timer will stay unchanged.",
      )
    )
      return;
    const time = Date.now();
    tick(time);
    control?.(action, time);
    workoutDialog.current?.close();
  }
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    // Both labels show whole seconds. Sleep until the next visible change.
    let handle: number | undefined;
    function refresh() {
      clearTimeout(handle);
      if (document.hidden) return;
      const time = Date.now();
      tick(time);
      const remaining = (s.timer.deadline ?? 0) - time;
      const rest = remaining > 0 ? ((remaining - 1) % 1000) + 1 : Infinity;
      const elapsed =
        control && !paused ? 1000 - (workoutMs(s, time) % 1000) : Infinity;
      const next = Math.min(rest, elapsed);
      if (Number.isFinite(next)) handle = window.setTimeout(refresh, next);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(handle);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [
    s.timer.deadline,
    s.started,
    s.stopwatch?.since,
    s.stopwatch?.elapsed,
    !!control,
  ]);
  const { deadline, left, seconds = 90 } = s.timer;
  const total = (s.timer.exerciseSeconds ?? seconds) * 1000;

  const [custom, type] = useState(String(seconds));
  function choose(value: number) {
    set({ deadline: null, seconds: value, left: value * 1000 });
    type(String(value));
    restDialog.current?.close();
  }
  const remaining = (time: number) =>
    deadline === null ? left : Math.max(0, Math.min(total, deadline - time));
  const ms = remaining(now);
  const running = deadline !== null && ms > 0;
  return (
    <>
      <div className="clock">
        <button
          aria-label="Set rest duration"
          aria-haspopup="dialog"
          className="timerReadout"
          onClick={() => restDialog.current?.showModal()}
        >
          <span>
            {ms ? timeLabel(ms + 999) : "Rest over"}
            <em>{s.timer.exerciseSeconds ? "Custom rest" : "Rest timer"}</em>
          </span>
          <ChevronDown />
        </button>
        <button
          onClick={() => {
            const time = Date.now();
            tick(time);
            set(
              running
                ? { ...s.timer, deadline: null, left: remaining(time) }
                : {
                    ...s.timer,
                    deadline: time + (ms || total),
                    left: ms || total,
                  },
            );
          }}
        >
          {running ? "Pause" : ms && ms < total ? "Resume" : "Start"}
        </button>
        <button
          aria-label="Reset timer"
          onClick={() => set({ ...s.timer, left: total, deadline: null })}
        >
          <RotateCcw />
        </button>
        {control && (
          <button
            className="timerReadout"
            aria-label="Workout timer"
            aria-haspopup="dialog"
            onClick={() => workoutDialog.current?.showModal()}
          >
            <span>
              {timeLabel(workoutMs(s, now))}
              <em>{paused ? "Paused" : "Workout"}</em>
            </span>
            <ChevronDown />
          </button>
        )}
      </div>
      {control && (
        <dialog
          ref={workoutDialog}
          className="timerDialog"
          aria-label="Workout timer controls"
        >
          <header>
            <div>
              <h3>Workout timer</h3>
            </div>
            <button
              aria-label="Close workout timer"
              onClick={() => workoutDialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <output>{timeLabel(workoutMs(s, now))}</output>
          <em>{paused ? "Stopped" : "Running"} · Rest timer is separate</em>
          <div className="shortcuts">
            <button
              className="primary"
              onClick={() => adjust(paused ? "start" : "pause")}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? (s.stopwatch?.elapsed ? "Resume" : "Start") : "Pause"}
            </button>
            <button onClick={() => adjust("reset")}>
              <RotateCcw />
              Reset
            </button>
          </div>
        </dialog>
      )}
      <dialog
        ref={restDialog}
        className="timerDialog"
        aria-label="Rest duration"
      >
        <header>
          <div>
            <h3>Rest duration</h3>
          </div>
          <button
            aria-label="Close rest duration"
            onClick={() => restDialog.current?.close()}
          >
            <X />
          </button>
        </header>
        <div className="quickChoices">
          {[30, 60, 90, 120, 180].map((n) => (
            <button
              key={n}
              aria-pressed={seconds === n}
              onClick={() => choose(n)}
            >
              {timeLabel(n * 1000)}
            </button>
          ))}
        </div>
        <label>
          Custom seconds (1–3600)
          <input
            inputMode="numeric"
            value={custom}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <button
          disabled={!/^\d+$/.test(custom) || +custom < 1 || +custom > 3600}
          onClick={() => choose(+custom)}
        >
          Set duration
        </button>
        <em>Resets rest time and saves your default.</em>
      </dialog>
    </>
  );
}

function Logger({
  canLeave,
  create,
  store,
  data,
  initial,
  back,
  finish,
}: Props & {
  initial: Session;
  finish: (s: Session) => void;
}) {
  const [s, render] = useState(initial);
  const [menu, selectMenu] = useState("");
  const focusRef = useRef<HTMLDialogElement>(null);
  const [position, focusSet] = useState<number | null>(null);
  const sequence = s.blocks.flatMap((block, i) =>
    block.sets.map((row, j) => ({ block, i, j, row })),
  );
  const current = position === null ? undefined : sequence[position];

  function launchFocus() {
    const next = sequence.findIndex((item) => !item.row.completed);
    focusSet(next < 0 ? sequence.length - 1 : next);
    focusRef.current?.showModal();
  }
  const [wide, setWide] = useState(
    () => matchMedia("(min-width: 720px)").matches,
  );
  useEffect(() => {
    const layout = matchMedia("(min-width: 720px)");
    const resize = () => setWide(layout.matches);
    layout.addEventListener("change", resize);
    return () => layout.removeEventListener("change", resize);
  }, []);
  const awake = useScreenAwake(data.options.awake);
  const [status, update] = useState("Saved");
  const [error, report] = useState("");
  const [busy, lock] = useState(false);
  useEffect(() => {
    canLeave.current = () => {
      if (status === "Saved" && !busy) return true;
      alert("Wait for Saved or retry saving before leaving this workout.");
      return false;
    };
    return () => {
      canLeave.current = () => true;
    };
  }, [status, busy, canLeave]);
  const pending = useRef<string[]>([]);
  const queue = useRef(Promise.resolve());
  const latest = useRef(initial);
  const failed = useRef(false);
  const previousSets = useMemo(() => {
    const index = new Map<string, ReturnType<typeof lastSets>>();
    // Only look up exercises actually shown, even with a very large library.
    return (b: Block) => {
      const key = b.id + b.kind + (b.target ? "work" : "all");
      if (!index.has(key)) {
        const sets = lastSets(data.history, b);
        index.set(
          key,
          b.target ? sets.filter((row) => row.type === "Work") : sets,
        );
      }
      return index.get(key)!;
    };
  }, [data.history]);

  function edit(action: (draft: Session) => void) {
    const previous = latest.current;
    const next = structuredClone(previous);
    action(next);
    next.revision = crypto.randomUUID();
    latest.current = next;
    render(next);
    if (!failed.current) pending.current.push(previous.revision);
    try {
      store.cache(next, pending.current);
    } catch {
      report("Recovery copy unavailable. Wait for Saved before leaving.");
    }
    if (failed.current) {
      update("Unsaved");
      return;
    }
    update("Saving…");
    queue.current = queue.current
      .then(async () => {
        if (failed.current) return;
        await store.writeDraft(previous.revision, next);
        pending.current.shift();
        if (latest.current === next) {
          update("Saved");
          store.clearCache(next.revision);
        }
      })
      .catch((e) => {
        failed.current = true;
        update("Unsaved");
        report(String(e));
      });
  }

  async function retry() {
    lock(true);
    try {
      await queue.current;
      const next = latest.current;
      await store.writeDraft(pending.current[0], next);
      pending.current = [];
      failed.current = false;
      store.clearCache(next.revision);
      report("");
      update("Saved");
    } catch (e) {
      update("Unsaved");
      report(String(e));
    } finally {
      lock(false);
    }
  }

  async function exit(action: "back" | "finish" | "discard") {
    if (
      action === "discard" &&
      !confirm("Discard this workout and all its sets?")
    )
      return;
    if (
      action === "finish" &&
      !confirm(
        completed
          ? `Finish workout with ${completed} completed work set${completed === 1 ? "" : "s"}? Unchecked sets stay incomplete.`
          : "Finish without any completed work sets? Time and notes will be saved in History. This won’t count toward totals or records.",
      )
    )
      return;
    lock(true);
    try {
      await queue.current;
      if (failed.current)
        throw Error("Save failed. Export the recovery copy before reloading.");
      if (action === "back") {
        back();
        return;
      }
      const done = await store.endWorkout(
        latest.current.revision,
        action === "discard",
      );
      if (done) finish(done);
      else back();
    } catch (e) {
      report(String(e));
      lock(false);
    }
  }

  function move(index: number, to: number) {
    edit((d) => {
      if (to < 0) {
        removeBlock(d, index);
        return;
      }
      const order = d.blocks.map((b) => b.id);
      const [item] = d.blocks.splice(index, 1);
      if (to >= 0) d.blocks.splice(to, 0, item);
      // Never silently link a different pair after a move.
      d.blocks.forEach((b, i) => {
        if (!i || order[order.indexOf(b.id) - 1] !== d.blocks[i - 1].id)
          b.linked = false;
      });
    });
  }
  const work = s.blocks
    .flatMap((b) => b.sets)
    .filter((x) => x.type !== "Warm-up");
  const completed = work.filter((x) => x.completed).length;
  const [query, search] = useState("");
  const [swap, replace] = useState("");
  const restFor = (id: string) =>
    visible(data, "exerciseRest")
      ? data.exercises.find((e) => e.id === id)?.rest
      : undefined;
  const blockIds = s.blocks.map((b) => b.id).join(",");
  const available = useMemo(() => {
    const used = new Set(blockIds.split(","));
    const items = data.exercises.filter((e) => !e.archived && !used.has(e.id));
    if (visible(data, "favorites"))
      items.sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite));
    return items;
  }, [blockIds, data.exercises, data.hidden]);
  const choices = useMemo(
    () =>
      query
        ? available.filter((e) =>
            matches(query, e.name, e.group, e.equipment ?? equipment[e.name]),
          )
        : available,
    [available, query],
  );
  return (
    <fieldset data-sort-list disabled={busy} className="logger">
      <header>
        <button aria-label="Back to Home" onClick={() => exit("back")}>
          <ArrowLeft />
        </button>
        <div>
          <small>{status}</small>
          <h2>{s.name}</h2>
          {awake && <em>{awake}</em>}
        </div>
        {sequence.length > 0 && visible(data, "focus") && (
          <button className="launchFocus" onClick={launchFocus}>
            <Maximize />
            Focus
          </button>
        )}
      </header>
      <dialog
        aria-label="Focus mode"
        className="focusView"
        ref={focusRef}
        onClose={(e) => {
          if (e.target === e.currentTarget) focusSet(null);
        }}
      >
        {position !== null && current && (
          <>
            <div className="focusInner">
              <header>
                <div>
                  <small>
                    {data.mode === "demo" ? "DEMO · " : ""}
                    {status}
                  </small>
                </div>
                <button
                  aria-label="Exit focus"
                  onClick={() => focusRef.current?.close()}
                >
                  <X />
                </button>
              </header>
              {error && <p role="alert">{error} Exit focus to review.</p>}
              <div className="focusWork">
                <small>
                  {current.row.type} · Set {current.j + 1} of{" "}
                  {current.block.sets.length}
                </small>
                <h2>{current.block.name}</h2>
                <SetRows
                  key={current.row.id}
                  only={current.j}
                  block={current.block}
                  previous={[]}
                  weightStep={data.weightStep}
                  change={(fn) =>
                    edit((d) =>
                      updateBlock(
                        d,
                        current.i,
                        fn,
                        data.options.autoRest,
                        Date.now(),
                        restFor(current.block.id),
                      ),
                    )
                  }
                />
              </div>
              <Clock
                s={s}
                set={(timer) =>
                  edit((d) => {
                    d.timer = timer;
                  })
                }
              />
              <div className="focusSteps">
                <button
                  aria-label="Previous set"
                  disabled={position === 0}
                  onClick={() => focusSet(position - 1)}
                >
                  <ChevronLeft />
                </button>
                {current.j === current.block.sets.length - 1 && (
                  <button
                    aria-label="Add set"
                    onClick={() => {
                      edit((d) =>
                        d.blocks[current.i].sets.push(newSet(current.row)),
                      );
                      focusSet(position + 1);
                    }}
                  >
                    <Plus />
                  </button>
                )}
                <button
                  className="primary"
                  onClick={() => {
                    if (position + 1 === sequence.length)
                      focusRef.current?.close();
                    else focusSet(position + 1);
                  }}
                >
                  {position + 1 === sequence.length
                    ? "Review workout"
                    : current.row.completed
                      ? "Next set"
                      : "Skip set"}
                  <ChevronRight />
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
      {error && (
        <section role="alert">
          {error}
          {status === "Unsaved" && (
            <>
              <button onClick={retry}>Retry save</button>
              <button
                onClick={() => {
                  if (
                    confirm(
                      "Reload the saved workout? Export your unsaved edits first.",
                    )
                  ) {
                    store.clearCache(latest.current.revision);
                    location.reload();
                  }
                }}
              >
                Reload saved workout
              </button>
            </>
          )}
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([JSON.stringify({ ...data, active: s })], {
                  type: "application/json",
                }),
              );
              a.download = "outlift-recovery.json";
              void download(a).catch((e) => alert(String(e)));
              setTimeout(() => URL.revokeObjectURL(a.href), 60000);
            }}
          >
            Export recovery copy
          </button>
        </section>
      )}
      <WorkoutTools data={data} store={store} />
      {position === null && (
        <Clock
          s={s}
          control={(action, time) =>
            edit((d) => {
              d.stopwatch = changeClock(d, action, time);
            })
          }
          set={(t) => edit((d) => (d.timer = t))}
        />
      )}
      {!s.blocks.length && <p>Add an exercise to log your first set.</p>}
      {s.blocks.map((b, i) => {
        const hint = data.exercises.find((e) => e.id === b.id)?.notes;
        return (
          <div className="exercisePair" key={b.id} data-sort-index={i}>
            <section className="block">
              {b.linked && <small>SUPERSET WITH PREVIOUS</small>}
              <article>
                {visible(data, "drag") && s.blocks.length > 1 && (
                  <Grip name={b.name} move={(to) => move(i, to)} />
                )}
                <span>
                  <h3>{b.name}</h3>
                  <em>
                    {b.group} · {b.kind}
                    {restFor(b.id) ? " · " + restFor(b.id) + "s rest" : ""}
                  </em>
                </span>
                <button
                  className="optionsToggle"
                  aria-label={"Options for " + b.name}
                  aria-expanded={menu === b.id}
                  onClick={() => selectMenu(menu === b.id ? "" : b.id)}
                >
                  {menu === b.id ? <X /> : <MoreHorizontal />}
                </button>
              </article>
              {menu === b.id && (
                <div
                  className="menu"
                  onClick={(e) => {
                    if ((e.target as Element).closest("button")) selectMenu("");
                  }}
                >
                  {visible(data, "replace") && available.length > 0 && (
                    <button onClick={() => replace(b.id)}>
                      <ArrowLeftRight />
                      Replace exercise
                    </button>
                  )}
                  {i > 0 && (
                    <button
                      onClick={() =>
                        edit((d) => (d.blocks[i].linked = !b.linked))
                      }
                    >
                      <Link2 />
                      {b.linked ? "Unlink superset" : "Superset with previous"}
                    </button>
                  )}
                  {i > 0 && (
                    <button onClick={() => move(i, i - 1)}>
                      <ArrowUp />
                      Move up
                    </button>
                  )}
                  {i < s.blocks.length - 1 && (
                    <button onClick={() => move(i, i + 1)}>
                      <ArrowDown />
                      Move down
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (confirm("Remove " + b.name + " and its sets?"))
                        move(i, -1);
                    }}
                  >
                    <Trash2 />
                    Remove exercise
                  </button>
                </div>
              )}
              {swap === b.id && (
                <div className="swap">
                  <select
                    aria-label={"Replace " + b.name}
                    value=""
                    onChange={(e) => {
                      const sub = available.find(
                        (ex) => ex.id === e.target.value,
                      );
                      if (
                        !sub ||
                        !confirm(
                          "Replace " +
                            b.name +
                            " and its sets and notes with " +
                            sub.name +
                            "? Undo will restore this exercise.",
                        )
                      )
                        return;
                      edit((d) => {
                        removeBlock(d, i);
                        d.blocks.splice(i, 0, newBlock(sub, data.history));
                        if (d.removed?.type === "exercise")
                          d.removed.replacement = sub.id;
                      });
                      replace("");
                    }}
                  >
                    <option disabled value="">
                      Choose replacement
                    </option>
                    {available.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} · {ex.group}
                      </option>
                    ))}
                  </select>
                  <button
                    aria-label="Cancel replacement"
                    onClick={() => replace("")}
                  >
                    <X />
                  </button>
                </div>
              )}
              {b.target && (
                <div className="goal">
                  Target · {targetText(b.target, data.unit)}
                </div>
              )}
              {hint && <p>{hint}</p>}
              <SetRows
                weightStep={data.weightStep}
                block={b}
                previous={previousSets(b)}
                change={(fn) =>
                  edit((d) =>
                    updateBlock(
                      d,
                      i,
                      fn,
                      data.options.autoRest,
                      Date.now(),
                      restFor(b.id),
                    ),
                  )
                }
              />
              <textarea
                rows={1}
                placeholder="Exercise notes"
                aria-label={b.name + " notes"}
                maxLength={3000}
                value={b.notes}
                onChange={(e) =>
                  edit((d) => (d.blocks[i].notes = e.target.value))
                }
              />
            </section>
            {wide && <ExerciseHistory block={b} data={data} />}
          </div>
        );
      })}
      {visible(data, "search") && (
        <details
          className="extra searchExercises"
          onToggle={(e) => {
            if (!e.currentTarget.open) search("");
          }}
        >
          <summary>Find exercise</summary>
          <input
            type="search"
            aria-label="Find exercise"
            placeholder="Name, muscle or equipment"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query.trim() && !choices.length && (
            <em>No matches. Try another search or create an exercise below.</em>
          )}
        </details>
      )}
      {
        <select
          value=""
          aria-label="Add exercise"
          onChange={(e) => {
            if (e.target.value === "custom") {
              if (canLeave.current()) create(true);
              return;
            }
            search("");
            const exercise = available.find((x) => x.id === e.target.value)!;
            edit((d) => {
              if (
                d.removed?.type === "exercise" &&
                d.removed.item.id === exercise.id
              ) {
                if (
                  d.removed.replacement &&
                  !confirm(
                    "Restore the original exercise and remove its replacement, including edits?",
                  )
                )
                  return;
                undoRemoval(d);
                return;
              }
              d.blocks.push(newBlock(exercise, data.history));
            });
          }}
        >
          <option value="" disabled>
            + Add exercise
          </option>
          <option value="custom">+ Create exercise</option>
          {choices.map((e) => (
            <option value={e.id} key={e.id}>
              {visible(data, "favorites") && e.favorite ? "★ " : ""}
              {e.name} · {e.kind}
              {s.removed?.type === "exercise" && s.removed.item.id === e.id
                ? " · Restore"
                : ""}
            </option>
          ))}
        </select>
      }

      {visible(data, "notes") && (
        <details className="panel extra">
          <summary>Workout notes</summary>
          <textarea
            aria-label="Workout notes"
            rows={3}
            placeholder="How did the session go?"
            maxLength={3000}
            value={s.notes ?? ""}
            onChange={(e) => edit((d) => (d.notes = e.target.value))}
          />
        </details>
      )}
      <p>
        Enter {data.unit} per dumbbell. Use assisted {data.unit} for assisted
        exercises. Tap a set number for warm-ups and drops.
      </p>
      <button onClick={() => exit("discard")}>Discard workout</button>
      <div className="dock">
        {s.removed && (
          <button
            className="undo"
            onClick={() => {
              if (
                s.removed?.type === "exercise" &&
                s.removed.replacement &&
                !confirm(
                  "Undo replacement? This removes the replacement and any edits to it.",
                )
              )
                return;
              edit(undoRemoval);
            }}
          >
            {s.removed.type === "exercise" && s.removed.replacement
              ? "Undo replacement · "
              : "Undo remove "}
            {s.removed.type === "set"
              ? "set " + (s.removed.index + 1)
              : s.removed.item.name}
          </button>
        )}
        {work.length > 0 && (
          <div className="workProgress">
            <span>
              {completed} / {work.length} work sets
            </span>
            <progress
              aria-label="Work sets completed"
              value={completed}
              max={work.length}
            />
          </div>
        )}
        <button className="primary" onClick={() => exit("finish")}>
          Finish workout
        </button>
      </div>
    </fieldset>
  );
}
