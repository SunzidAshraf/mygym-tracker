import { useState } from "react";
import { isRun, pace } from "./extras";
import { ArrowLeft, Activity } from "lucide-react";
import { localDate } from "./calendar";
import type { Journal, Store } from "./data";
import { sports, logActivity } from "./outdoors";
import type { Session } from "./session";
function localTime(d: Date) {
  return localDate(d) + "T" + d.toTimeString().slice(0, 5);
}
export function ActivityLog({
  data,
  store,
  close,
  original,
  repeat,
  initial,
  running,
}: {
  data: Journal;
  store: Store;
  original?: Session;
  repeat?: Session;
  initial?: string;
  running?: boolean;
  close: (saved?: string) => void;
}) {
  const block = (original ?? repeat)?.blocks[0];
  const set = block?.sets[0];
  const [name, pick] = useState(
    block?.name ?? initial ?? (running === false ? "Football" : "Running"),
  );
  const [other, type] = useState("");
  const [finish, date] = useState(() =>
    localTime(new Date(original?.ended ?? Date.now())),
  );
  const [minutes, duration] = useState(set?.first ?? "");
  const [distance, measure] = useState(
    set?.second ??
      (name === "Marathon"
        ? "42.195"
        : name === "Half marathon"
          ? "21.098"
          : ""),
  );
  const [notes, write] = useState(original?.blocks[0]?.notes ?? "");
  const [busy, lock] = useState(false);
  const [error, report] = useState("");
  const choices = [
    ...new Set([
      ...sports,
      ...(block ? [block.name] : []),
      ...(initial ? [initial] : []),
      ...data.exercises
        .filter((e) => !e.archived && e.kind === "Cardio")
        .map((e) => e.name),
    ]),
  ].filter((s) => running === undefined || isRun(s) === running);
  async function save() {
    lock(true);
    try {
      if (running === false && isRun((name || other).trim()))
        throw Error("Use Running & marathons for runs.");
      const next = logActivity(data, {
        name: name || other,
        finish,
        minutes,
        distance,
        notes,
      });
      if (original) {
        next.history = next.history.filter((s) => s.id !== original.id);
        next.history[0].id = original.id;
      }
      await store.save(data, next);
      close(next.history[0].name);
    } catch (e) {
      report(e instanceof Error ? e.message : String(e));
      lock(false);
    }
  }
  function choose(value: string) {
    pick(value);
    if (value === "Marathon") measure("42.195");
    else if (value === "Half marathon") measure("21.098");
    else if (value !== name) measure("");
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <fieldset disabled={busy} className="logger outdoor">
        <header>
          <button
            type="button"
            aria-label="Back"
            onClick={() => {
              if (
                !(minutes || notes || other || distance) ||
                confirm("Discard this activity entry?")
              )
                close();
            }}
          >
            <ArrowLeft />
          </button>
          <div>
            <small>OUTLIFT</small>
            <h2>{original ? "Edit activity" : "Log activity"}</h2>
          </div>
        </header>
        <section className="panel">
          <h3>
            <Activity />
            {running ? "Running & marathons" : "Sports & outdoors"}
          </h3>
          <label>
            Activity type
            <select value={name} onChange={(e) => choose(e.target.value)}>
              {choices.map((s) => (
                <option key={s}>{s}</option>
              ))}
              {!running && <option value="">Other activity</option>}
            </select>
          </label>
          {!name && (
            <label>
              Activity name
              <input
                required
                maxLength={80}
                value={other}
                onChange={(e) => type(e.target.value)}
              />
            </label>
          )}
          <label>
            Finished at
            <input
              type="datetime-local"
              required
              value={finish}
              onChange={(e) => date(e.target.value)}
            />
          </label>
          <div className="activityFields">
            <label>
              Minutes
              <input
                required
                inputMode="decimal"
                value={minutes}
                placeholder="Duration"
                onChange={(e) => duration(e.target.value)}
              />
            </label>
            <label>
              Distance (km)
              <input
                inputMode="decimal"
                placeholder="Optional"
                value={distance}
                onChange={(e) => measure(e.target.value)}
              />
            </label>
          </div>
          {isRun(name) && pace(minutes, distance) && (
            <div className="milestone">
              Average pace · {pace(minutes, distance)}
            </div>
          )}
          <label>
            Notes
            <textarea
              rows={2}
              maxLength={3000}
              placeholder="Route, match, conditions…"
              value={notes}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <em>
            Saved to History by start date. Activities count toward training
            totals and leave your gym schedule unchanged.
          </em>
        </section>
        <div className="dock">
          {error && <p role="alert">{error}</p>}
          <button className="primary">
            {original ? "Save changes" : "Save activity"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
