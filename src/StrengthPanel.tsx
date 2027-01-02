import { useState, type ComponentType } from "react";
import type { Journal, Store } from "./data";
import { displayWeight, toKg, type Unit } from "./units";
import {
  cap,
  currentWeight,
  eligible,
  estimates,
  grade,
  lifts,
  source,
  strengthHistory,
  thresholds,
  tiers,
  type Lift,
} from "./strength";
import { PlateCalculator } from "./TrainingTools";
import "./strength.css";

type Props = { data: Journal; today: string };
const fmt = (kg: number, unit: Unit) =>
  Number(displayWeight(kg, unit).toFixed(2)) + " " + unit;
function Rating({
  lift,
  max,
  bw,
  unit,
}: {
  lift: Lift;
  max: number;
  bw: number;
  unit: Unit;
}) {
  const { index, level, next, progress } = grade(lift, max, bw);
  return (
    <div className="rating">
      <strong>{level}</strong> · {(max / bw).toFixed(2)}× body weight
      <progress
        value={progress}
        max={1}
        aria-label={lift + " level progress"}
      />
      <em>
        {next
          ? tiers[index + 1] +
            " · " +
            (index === 4 ? "over " : "") +
            fmt(next, unit)
          : "Highest reference band"}
        {bw > cap ? " · capped reference" : ""}
      </em>
    </div>
  );
}
export function StrengthWidget({ data, today }: Props) {
  const bw = currentWeight(data, today);
  return (
    <section className="panel">
      <h3>Strength Levels</h3>
      {strengthHistory(data, today).map(({ lift, best }) => (
        <div className="record" key={lift}>
          {lift}
          <b>
            {best
              ? bw
                ? grade(lift, best.max, bw).level
                : fmt(best.max, data.unit)
              : "—"}
          </b>
        </div>
      ))}
      <em>
        Men’s reference · all-time bests
        {bw ? " at " + fmt(bw, data.unit) : " · add body weight for levels"}
      </em>
    </section>
  );
}
function Calculator({ unit, bw }: { unit: Unit; bw: number }) {
  const [lift, setLift] = useState<Lift>("Squat");
  const [fields, set] = useState({
    weight: bw ? String(displayWeight(bw, unit)) : "",
    load: "",
    reps: "",
    compare: "",
  });
  function input(key: keyof typeof fields, label: string) {
    return (
      <label>
        {label}
        {key !== "reps" ? " (" + unit + ")" : ""}
        <input
          inputMode={key === "reps" ? "numeric" : "decimal"}
          value={fields[key]}
          onChange={(e) => set({ ...fields, [key]: e.target.value })}
        />
      </label>
    );
  }
  function number(s: string) {
    return /^\d{1,6}([.,]\d{1,3})?$/.test(s)
      ? toKg(Number(s.replace(",", ".")), unit)
      : 0;
  }
  const result = estimates(
    number(fields.load),
    /^\d+$/.test(fields.reps) ? Number(fields.reps) : 0,
  );
  const weight = number(fields.weight),
    compare = number(fields.compare);
  return (
    <section className="panel">
      <h3>1RM Calculator</h3>
      <p>Try a set without saving it. Include the bar once in the total.</p>
      <label>
        Lift
        <select value={lift} onChange={(e) => setLift(e.target.value as Lift)}>
          {lifts.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <div className="strengthInputs">
        {input("load", "Total load")}
        {input("reps", "Reps (1–12)")}
        {input("weight", "Body weight")}
        {input("compare", "Compare at")}
      </div>
      {result ? (
        <div aria-live="polite">
          <h3>
            {+fields.reps === 1 ? "Single" : "Epley"} ·{" "}
            {fmt(result.epley, unit)}
          </h3>
          {+fields.reps > 1 && <em>Brzycki · {fmt(result.brzycki, unit)}</em>}
          {[weight, compare].map((w, i) =>
            w > 0 ? (
              <div key={i}>
                <h4>At {fmt(w, unit)}</h4>
                <Rating lift={lift} max={result.epley} bw={w} unit={unit} />
              </div>
            ) : null,
          )}
          {(!weight || (fields.compare && !compare)) && (
            <p>Use a positive body weight for each comparison.</p>
          )}
        </div>
      ) : (
        <p>Enter a positive load and 1–12 whole reps.</p>
      )}
      <PlateCalculator />
    </section>
  );
}
function Mapping({ data, store }: { data: Journal; store: Store }) {
  const [error, report] = useState(""),
    [busy, wait] = useState(false);
  async function save(lift: Lift, id: string) {
    wait(true);
    report("");
    try {
      await store.save(data, {
        ...data,
        liftMap: { ...data.liftMap, [lift]: id || null },
      });
    } catch (e) {
      report(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <details>
      <summary>Choose barbell exercises</summary>
      <p>
        Match each lift to one free-weight exercise. Use full-depth squats and
        paused bench presses.
      </p>
      {lifts.map((l) => (
        <label key={l}>
          {l}
          <select
            disabled={busy}
            value={source(data, l) ?? ""}
            onChange={(e) => save(l, e.target.value)}
          >
            <option value="">Unlinked</option>
            {data.exercises
              .filter(
                (e) =>
                  eligible(e) &&
                  !lifts.some(
                    (other) => other !== l && source(data, other) === e.id,
                  ),
              )
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.archived ? " (archived)" : ""}
                </option>
              ))}
          </select>
        </label>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
type PlotType = ComponentType<{
  points: (readonly [string, number])[];
  units: string;
}>;
export function Strength({
  data,
  today,
  calculator,
  store,
  Plot,
}: Props & { calculator: boolean; store: Store; Plot: PlotType }) {
  const bw = currentWeight(data, today),
    unit = data.unit;
  return (
    <div className="strength">
      {calculator ? (
        <Calculator unit={unit} bw={bw} />
      ) : (
        <>
          <section className="panel">
            <h3>Strength Levels</h3>
            <p>
              All-time bests ·{" "}
              {bw
                ? "latest body weight " + fmt(bw, unit)
                : "Add a Body weight entry to see levels."}
            </p>
            <Mapping data={data} store={store} />
          </section>
          {strengthHistory(data, today).map(({ lift, best, points }) => (
            <section key={lift} className="panel">
              <h3>{lift}</h3>
              {best ? (
                <>
                  <b>{fmt(best.max, unit)}</b> ·{" "}
                  {best.reps === 1 ? "Logged single" : "Estimated 1RM"}
                  <em>
                    {best.day} · {fmt(best.load, unit)} × {best.reps}
                  </em>
                  {bw > 0 && (
                    <Rating lift={lift} max={best.max} bw={bw} unit={unit} />
                  )}
                  <details>
                    <summary>Session bests · {points.length}</summary>
                    <Plot
                      key={source(data, lift)}
                      units={unit}
                      points={points.map((p) => [
                        p.day,
                        displayWeight(p.max, unit),
                      ])}
                    />
                  </details>
                </>
              ) : (
                <p>
                  {source(data, lift)
                    ? "Finish a work set of 1–12 reps to see your first result."
                    : "Choose a matching barbell exercise above."}
                </p>
              )}
            </section>
          ))}
        </>
      )}
      <section className="panel">
        <b>Men’s strength reference</b>
        <p>
          These comparisons are estimates. They don’t measure technique or
          account for age.
        </p>
        <details>
          <summary>Standards & calculations</summary>
          <p>
            A single uses its logged load. For 2–12 reps, Epley uses load × (1 +
            reps / 30). Brzycki uses load × 36 / (37 − reps) for comparison
            only.
          </p>
          <p>
            Outlift uses the introductory upper weight as the start of Beginner
            and the Beginner target as the start of Intermediate. Higher bands
            win overlaps. Freak starts strictly above the last number.
            Benchmarks cap body weight at 250 lb (113.4 kg). Ratios use actual
            weight.
          </p>
          {lifts.map((l) => (
            <div key={l}>
              <h4>{l}</h4>
              {tiers.map((t, i) => {
                const values = thresholds(l, 100);
                return (
                  <div className="record" key={t}>
                    {t}
                    <b>
                      {i === 0
                        ? "Below " + fmt(values[0], unit)
                        : i === 1
                          ? "From " + fmt(values[0], unit)
                          : (i === 5 ? "Over " : "From ") +
                            values[i - 1] / 100 +
                            "×"}
                    </b>
                  </div>
                );
              })}
            </div>
          ))}
          <a
            href="https://jeffnippard.com/blogs/news/how-strong-should-you-be-noob-to-freak-1"
            target="_blank"
            rel="noreferrer"
          >
            Jeff Nippard’s original article ↗
          </a>
        </details>
      </section>
    </div>
  );
}
