import { newBlock } from "./session";
import { useState } from "react";
import { ArrowLeft, ArrowUp, ArrowDown, X } from "lucide-react";
import {
  kinds,
  type Exercise,
  type Routine,
  type Journal,
  type Store,
} from "./data";

type Props = {
  base: Journal;
  item: Routine | Exercise;
  store: Store;
  done: (revision?: string) => void;
  addToWorkout?: boolean;
};
export function Editor({ base, item, store, done, addToWorkout }: Props) {
  const [x, change] = useState(item);
  const [error, report] = useState("");
  const existing = [...base.exercises, ...base.routines].some(
    (e) => e.id === x.id,
  );
  const label = "items" in x ? "routine" : "exercise";
  function back() {
    if (
      JSON.stringify(item) === JSON.stringify(x) ||
      confirm("Discard unsaved changes?")
    )
      done();
  }
  async function save(value: Routine | Exercise) {
    const next = structuredClone(base);
    function replace<T extends { id: string }>(list: T[], row: T) {
      const i = list.findIndex((t) => t.id === row.id);
      if (i < 0) list.push(row);
      else list[i] = row;
    }
    if ("items" in value) replace(next.routines, value);
    else {
      replace(next.exercises, value);
      if (addToWorkout && next.active) {
        next.active.blocks.push(newBlock(value, base.history));
        next.active.revision = crypto.randomUUID();
      }
    }
    try {
      await store.save(base, next);
      done(addToWorkout ? next.active?.revision : undefined);
    } catch (e) {
      report(String(e));
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(x);
      }}
    >
      <header>
        <button type="button" aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <h2>
          {existing ? "Edit" : "New"} {label}
        </h2>
      </header>
      <label>
        Name
        <input
          required
          maxLength={80}
          pattern=".*\S.*"
          value={x.name}
          onChange={(e) => change({ ...x, name: e.target.value })}
        />
      </label>
      {"kind" in x ? (
        <>
          <label>
            Muscle group
            <input
              required
              pattern=".*\S.*"
              list="groups"
              maxLength={80}
              value={x.group}
              onChange={(e) => change({ ...x, group: e.target.value })}
            />
          </label>
          <datalist id="groups">
            {[...new Set(base.exercises.map((e) => e.group))].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </datalist>
          <label>
            Type
            <select
              value={x.kind}
              onChange={(e) =>
                change({ ...x, kind: e.target.value as Exercise["kind"] })
              }
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Notes
            <textarea
              rows={4}
              maxLength={3000}
              value={x.notes}
              onChange={(e) => change({ ...x, notes: e.target.value })}
            />
          </label>
        </>
      ) : (
        <>
          <h3>Exercise order</h3>
          {x.items.map((id, i) => {
            const ex = base.exercises.find((e) => e.id === id)!;
            function move(delta: number) {
              const items = [...("items" in x ? x.items : [])];
              items.splice(i, 1);
              items.splice(i + delta, 0, id);
              if ("items" in x) change({ ...x, items });
            }
            return (
              <article key={id}>
                <span>
                  {ex.name}
                  {ex.archived ? " (archived)" : ""}
                </span>
                <button
                  type="button"
                  aria-label="Move up"
                  disabled={!i}
                  onClick={() => move(-1)}
                >
                  <ArrowUp />
                </button>
                <button
                  type="button"
                  aria-label="Move down"
                  disabled={i === x.items.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowDown />
                </button>
                <button
                  type="button"
                  aria-label="Remove"
                  onClick={() =>
                    change({ ...x, items: x.items.filter((v) => v !== id) })
                  }
                >
                  <X />
                </button>
              </article>
            );
          })}
          <select
            aria-label="Add exercise"
            value=""
            onChange={(e) =>
              change({ ...x, items: [...x.items, e.target.value] })
            }
          >
            <option value="" disabled>
              + Add exercise
            </option>
            {base.exercises
              .filter((e) => !e.archived && !x.items.includes(e.id))
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} · {e.kind}
                </option>
              ))}
          </select>
        </>
      )}
      {existing && (
        <button
          type="button"
          onClick={() => void save({ ...x, archived: !x.archived })}
        >
          {item.archived ? "Unarchive" : "Archive"} {label}
        </button>
      )}
      <div className="dock">
        {error && <p role="alert">{error}</p>}
        <button className="primary">Save {label}</button>
      </div>
    </form>
  );
}
