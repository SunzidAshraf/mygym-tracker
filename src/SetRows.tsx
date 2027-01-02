import { loadText, WeightUnit } from "./units";
import {
  memo,
  useRef,
  useLayoutEffect,
  useCallback,
  useContext,
  useState,
} from "react";
import { Check, Plus, Minus, Trash2 } from "lucide-react";
import {
  type Block,
  type Entry,
  newSet,
  validEntry,
  describe,
} from "./session";
type Props = {
  only?: number;
  weightStep: number;
  block: Block;
  previous: Entry[];
  change: (fn: (b: Block) => void) => void;
};
// Drafts are cloned on edit. Compare the small row values so typing in one
// exercise doesn't rebuild every other exercise's inputs and icons.
function sameRows(a: Entry[], b: Entry[]) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((x, i) => {
        const y = b[i];
        return (
          x.id === y.id &&
          x.first === y.first &&
          x.second === y.second &&
          x.unit === y.unit &&
          x.completed === y.completed &&
          x.type === y.type
        );
      }))
  );
}
export function SetRows(props: Props) {
  // Always edit the current block index, including immediately after a reorder.
  const handler = useRef(props.change);
  useLayoutEffect(() => {
    handler.current = props.change;
  }, [props.change]);
  const change = useCallback<Props["change"]>((fn) => handler.current(fn), []);
  return <TableRows {...props} change={change} />;
}
const TableRows = memo(
  function TableRows({ block: b, previous, change, weightStep, only }: Props) {
    const [open, select] = useState("");
    const [error, warn] = useState("");
    const cardio = b.kind === "Cardio";
    const body = b.kind === "Bodyweight";
    const unit = useContext(WeightUnit);
    const load =
      b.kind === "Assisted" ? "Assist " + unit : cardio ? "Minutes" : unit;
    const count = cardio ? "km" : "Reps";
    return (
      <>
        <div className="columns">
          {only === undefined && (
            <>
              <span>Set</span>
              <span>Previous</span>
            </>
          )}
          <span>{body ? "" : load}</span>
          <span>{count}</span>
          <Check />
        </div>
        {b.sets.map((x, i) => {
          if (only !== undefined && i !== only) return null;
          const last = previous[i];
          function patch(fields: Partial<Entry>) {
            warn("");
            change((d) => {
              const row = d.sets[i];
              Object.assign(row, fields);
              if (!validEntry(d, row)) row.completed = false;
            });
          }
          function step(delta: number) {
            const kg = Number(loadText(x, unit).replace(",", ".")) || 0;
            patch({
              unit,
              first: String(
                Number(Math.min(999999, Math.max(0, kg + delta)).toFixed(3)),
              ),
            });
          }
          function field(key: "first" | "second", label: string) {
            const integer = key === "second" && !cardio;
            return (
              <input
                aria-label={label + " " + (i + 1)}
                inputMode={integer ? "numeric" : "decimal"}
                placeholder="–"
                value={key === "first" && !cardio ? loadText(x, unit) : x[key]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const value = e.target.value;
                  if (
                    (integer ? /^\d{0,6}$/ : /^\d{0,6}([.,]\d{0,3})?$/).test(
                      value,
                    )
                  )
                    patch(
                      key === "first" && !cardio
                        ? { first: value, unit }
                        : { [key]: value },
                    );
                  else {
                    patch({ completed: false });
                    warn(
                      "Set " +
                        (i + 1) +
                        " unchecked. Previous value kept. Enter " +
                        (integer
                          ? "whole reps."
                          : "up to three decimal places."),
                    );
                  }
                }}
              />
            );
          }
          return (
            <div key={x.id} className={x.completed ? "logged" : ""}>
              <div className="columns">
                {only === undefined && (
                  <>
                    <button
                      aria-label={"Set " + (i + 1) + " options"}
                      aria-expanded={open === x.id}
                      onClick={() => select(open === x.id ? "" : x.id)}
                    >
                      {x.type === "Work"
                        ? i + 1
                        : x.type === "Drop"
                          ? "D"
                          : "W"}
                    </button>
                    <span>
                      {last
                        ? (last.type === "Work" ? "" : last.type + " · ") +
                          describe(b, last, unit)
                        : "—"}
                    </span>
                  </>
                )}
                {body ? <span /> : field("first", load)}
                {field("second", count)}
                <button
                  aria-label={"Complete set " + (i + 1)}
                  aria-pressed={x.completed}
                  onClick={() => {
                    if (!x.completed && !validEntry(b, x)) {
                      warn(
                        cardio
                          ? "Enter minutes. Distance in km is optional."
                          : body
                            ? "Enter reps."
                            : "Enter " + unit + " and reps.",
                      );
                      return;
                    }
                    patch({ completed: !x.completed });
                  }}
                >
                  <Check />
                </button>
              </div>
              {open === x.id && (
                <div className="setTools">
                  {!body && !cardio && (
                    <article>
                      <button
                        aria-label={"Decrease by " + weightStep + " " + unit}
                        onClick={() => step(-weightStep)}
                      >
                        <Minus />
                        {weightStep} {unit}
                      </button>
                      <button
                        aria-label={"Increase by " + weightStep + " " + unit}
                        onClick={() => step(weightStep)}
                      >
                        <Plus />
                        {weightStep} {unit}
                      </button>
                    </article>
                  )}
                  <article>
                    <select
                      aria-label="Set type"
                      value={x.type}
                      onChange={(e) =>
                        patch({ type: e.target.value as Entry["type"] })
                      }
                    >
                      <option>Work</option>
                      <option>Warm-up</option>
                      <option>Drop</option>
                    </select>
                    <button
                      aria-label="Remove set"
                      onClick={() => {
                        if (
                          (x.completed || x.first || x.second) &&
                          !confirm("Remove set?")
                        )
                          return;
                        change((d) => d.sets.splice(i, 1));
                        select("");
                      }}
                    >
                      <Trash2 />
                    </button>
                  </article>
                </div>
              )}
            </div>
          );
        })}
        {error && <p role="alert">{error}</p>}
        {only === undefined && (
          <button
            onClick={() =>
              change((d) =>
                d.sets.push(newSet(previous[d.sets.length] ?? d.sets.at(-1))),
              )
            }
          >
            <Plus />
            Add set
          </button>
        )}
      </>
    );
  },
  (a, b) =>
    a.only === b.only &&
    a.weightStep === b.weightStep &&
    a.block.id === b.block.id &&
    a.block.kind === b.block.kind &&
    sameRows(a.previous, b.previous) &&
    sameRows(a.block.sets, b.block.sets),
);
