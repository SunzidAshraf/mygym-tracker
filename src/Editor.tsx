import { equipment } from "./data";
import { visible } from "./extras";
import { Grip } from "./Drag";
import { targetText } from "./TrainingTools";
import { loadText } from "./units";
import { newBlock, target, type Target } from "./session";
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
    if ("items" in value) {
      const targets = Object.fromEntries(
        Object.entries(value.targets ?? {}).filter(([id]) =>
          value.items.includes(id),
        ),
      );
      if (Object.values(targets).some((t) => !target.safeParse(t).success)) {
        report(
          "Use 1–100 sets, whole positive reps and valid loads or durations with up to three decimals.",
        );
        return;
      }
      replace(next.routines, { ...value, targets });
    } else {
      if (
        next.exercises.some((e) => e.id === value.id && e.kind !== value.kind)
      ) {
        for (const routine of next.routines)
          if (routine.targets) delete routine.targets[value.id];
      }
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
      data-sort-list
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
          {visible(base, "search") && (
            <label>
              Equipment
              <input
                maxLength={80}
                value={x.equipment ?? equipment[x.name] ?? ""}
                placeholder="e.g. Cable"
                onChange={(e) => change({ ...x, equipment: e.target.value })}
              />
            </label>
          )}
          {visible(base, "favorites") && (
            <button
              type="button"
              aria-pressed={!!x.favorite}
              onClick={() => change({ ...x, favorite: !x.favorite })}
            >
              {x.favorite ? "★ Favorite" : "☆ Favorite"}
            </button>
          )}
          {visible(base, "exerciseRest") && (
            <label>
              Rest after a set (seconds)
              <input
                type="number"
                min={1}
                max={3600}
                inputMode="numeric"
                placeholder="Use workout timer"
                value={x.rest ?? ""}
                onChange={(e) =>
                  change({
                    ...x,
                    rest: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
              />
              <em>Used when automatic rest is on.</em>
            </label>
          )}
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
          <em className="targetHint">
            Targets prefill work sets. Blank fields use the last workout. You
            can change each set during training.
          </em>
          {x.items.map((id, i) => {
            const ex = base.exercises.find((e) => e.id === id)!;
            const plan = x.targets?.[id];
            const cardio = ex.kind === "Cardio";
            const setPlan = (next?: Target) => {
              const targets = { ...x.targets };
              if (next) targets[id] = { ...next, pattern: undefined };
              else delete targets[id];
              change({ ...x, targets });
            };
            function move(delta: number) {
              const items = [...("items" in x ? x.items : [])];
              items.splice(i, 1);
              items.splice(i + delta, 0, id);
              if ("items" in x) change({ ...x, items });
            }
            return (
              <div className="targetRow" key={id} data-sort-index={i}>
                <article>
                  {visible(base, "drag") && x.items.length > 1 && (
                    <Grip name={ex.name} move={(to) => move(to - i)} />
                  )}
                  <span>
                    {ex.name}
                    {plan?.pattern && (
                      <em>Saved rows · changing targets replaces them</em>
                    )}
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
                <button
                  type="button"
                  className="targetButton"
                  aria-label={"Target for " + ex.name}
                  aria-pressed={!!plan}
                  onClick={() =>
                    setPlan(
                      plan
                        ? undefined
                        : {
                            kind: ex.kind,
                            unit: base.unit,
                            sets: cardio ? 1 : 3,
                            first: "",
                            second: "",
                          },
                    )
                  }
                >
                  {plan ? "Clear target" : "+ Set target"}
                </button>
                {plan && (
                  <>
                    <div className="toolGrid">
                      <label>
                        Sets
                        <input
                          aria-label={ex.name + " sets"}
                          inputMode="numeric"
                          value={plan.sets || ""}
                          onChange={(e) => {
                            if (/^\d{0,3}$/.test(e.target.value))
                              setPlan({
                                ...plan,
                                sets: Number(e.target.value),
                              });
                          }}
                        />
                      </label>
                      {ex.kind !== "Bodyweight" && (
                        <label>
                          {cardio
                            ? "Minutes"
                            : ex.kind === "Assisted"
                              ? "Assist " + base.unit
                              : base.unit}
                          <input
                            inputMode="decimal"
                            placeholder="Last"
                            value={
                              cardio ? plan.first : loadText(plan, base.unit)
                            }
                            onChange={(e) =>
                              setPlan({
                                ...plan,
                                unit: base.unit,
                                first: e.target.value,
                              })
                            }
                          />
                        </label>
                      )}
                      <label>
                        {cardio ? "km" : "Reps"}
                        <input
                          inputMode={cardio ? "decimal" : "numeric"}
                          placeholder="Last"
                          value={plan.second}
                          onChange={(e) =>
                            setPlan({ ...plan, second: e.target.value })
                          }
                        />
                      </label>
                    </div>
                    <em>{targetText(plan, base.unit)}</em>
                  </>
                )}
              </div>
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
