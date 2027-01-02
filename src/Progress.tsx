import { Steps, available } from "./StepsPanel";
import { Strength } from "./StrengthPanel";
import { labels, visible } from "./extras";
import { Insights } from "./Insights";
import { toKg, displayWeight, loadKg } from "./units";
import { totals } from "./stats";
import { memo, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Metrics, Records } from "./Metrics";
import { estimatedMax } from "./calculations";
import type { Journal, Store } from "./data";
import {
  activity,
  groupRows,
  periodStart,
  ranges,
  type RangeName,
} from "./dashboard";
import { dateOf, offset } from "./calendar";
import { useToday } from "./Home";

type Point = readonly [string, number];
const Plot = memo(function Plot({
  points,
  units,
}: {
  points: Point[];
  units: string;
}) {
  const [focus, inspect] = useState<number | null>(null);
  const [expanded, expand] = useState(false);
  const [limit, show] = useState(100);
  // Scrubbing only moves the cursor. Build the static SVG once per series.
  const { values, coords, trace } = useMemo(() => {
    const values = points.map((p) => p[1]);
    const min = values.reduce((a, b) => Math.min(a, b), Infinity);
    const max = values.reduce((a, b) => Math.max(a, b), -Infinity);
    const coords = values.map((v, i) => [
      values.length === 1 ? 150 : 8 + (i * 284) / (values.length - 1),
      max === min ? 54 : 96 - (84 * (v - min)) / (max - min),
    ]);
    const path = coords.map((p) => p.join(",")).join(" ");
    const trace = coords.length ? (
      <>
        <polygon
          fill="currentColor"
          opacity=".1"
          points={
            coords[0][0] + ",106 " + path + " " + coords.at(-1)![0] + ",106"
          }
        />
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          points={path}
        />
        {coords.map(([x, y], i) =>
          // Keep the complete polyline, but avoid thousands of overlapping markers.
          i % Math.ceil(coords.length / 120) !== 0 &&
          i !== coords.length - 1 ? null : (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={coords.length > 60 ? 1 : 3.2}
              fill="currentColor"
            >
              <title>
                {points[i][0]} · {values[i]} {units}
              </title>
            </circle>
          ),
        )}
      </>
    ) : null;
    return { values, coords, trace };
  }, [points, units]);
  if (!points.length) return <p>No entries in this range.</p>;
  const index =
    focus === null ? points.length - 1 : Math.min(focus, points.length - 1);
  const [day, value] = points[index];
  const delta = index ? Number((value - values[index - 1]).toFixed(3)) : null;
  function point(svg: SVGSVGElement, clientX: number) {
    const box = svg.getBoundingClientRect();
    const ratio = (((clientX - box.left) / box.width) * 300 - 8) / 284;
    inspect(
      Math.max(
        0,
        Math.min(points.length - 1, Math.round(ratio * (points.length - 1))),
      ),
    );
  }
  return (
    <>
      <div className="plotHeader">
        <div className="plotLabel">
          {value} {units}
          <em>
            {index === points.length - 1 ? "Latest · " : ""}
            {day}
          </em>
        </div>
        {delta !== null && (
          <div className="plotReadout">
            {delta > 0 ? "+" : ""}
            {delta} {units}
            <em>vs previous</em>
          </div>
        )}
      </div>
      <svg
        className="plot"
        viewBox="0 0 300 110"
        aria-label={units + " over time"}
        role="slider"
        tabIndex={0}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={index + 1}
        aria-valuetext={day + " · " + value + " " + units}
        onPointerDown={(e) => point(e.currentTarget, e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons === 1) point(e.currentTarget, e.clientX);
        }}
        onKeyDown={(e) => {
          const next: Record<string, number> = {
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            ArrowLeft: index - 1,
            ArrowDown: index - 1,
            End: points.length - 1,
            Home: 0,
          };
          if (Object.hasOwn(next, e.key)) {
            e.preventDefault();
            inspect(Math.min(points.length - 1, Math.max(0, next[e.key])));
          }
        }}
      >
        {[12, 54, 96].map((y) => (
          <path
            key={y}
            d={"M0 " + y + " h300"}
            stroke="var(--border)"
            strokeDasharray="3 5"
          />
        ))}
        {trace}
        <line
          x1={coords[index][0]}
          x2={coords[index][0]}
          y1={coords[index][1]}
          y2="106"
          stroke="currentColor"
          strokeDasharray="3 3"
          opacity=".6"
        />
        <circle
          cx={coords[index][0]}
          cy={coords[index][1]}
          r="5"
          stroke="var(--surface)"
          strokeWidth="2"
          fill="currentColor"
        />
      </svg>
      <div className="heading">
        <em>{points[0][0]}</em>
        <em>{points.at(-1)![0]}</em>
      </div>
      <details onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>View values</summary>
        <div className="scroll">
          {expanded &&
            points.slice(0, limit).map(([day, n], i) => (
              <article key={i}>
                <span>{day}</span>
                {n} {units}
              </article>
            ))}
          {expanded && limit < points.length && (
            <button onClick={() => show(limit + 100)}>Show more values</button>
          )}
        </div>
      </details>
    </>
  );
});
function MuscleChart({ groups }: { groups: Point[] }) {
  const total = groups.reduce((sum, row) => sum + row[1], 0);
  if (!total) return null;
  let end = 0;
  const palette = [
    "var(--accent)",
    "#83d5ff",
    "#b2a3ff",
    "#ffb985",
    "#76e5c7",
    "#f59ac1",
  ];
  const slices = groups.map(([, count], i) => {
    const start = end;
    end += (100 * count) / total;
    return palette[i % palette.length] + " " + start + "% " + end + "%";
  });
  return (
    <div className="splitChart">
      <div
        className="ring"
        role="img"
        aria-label={total + " sets by muscle group"}
        style={{ background: "conic-gradient(" + slices.join(",") + ")" }}
      >
        <div>
          {total}
          <em>sets</em>
        </div>
      </div>
      <div>
        {groups.map(([name, n], i) => (
          <div key={name} className="legend">
            <i style={{ background: palette[i % palette.length] }} />
            {name}{" "}
            <strong>
              {n} <span>· {Math.round((100 * n) / total)}%</span>
            </strong>
          </div>
        ))}
      </div>
    </div>
  );
}
const Bars = memo(function Bars({ items }: { items: Point[] }) {
  const max = Math.max(1, ...items.map((p) => p[1]));
  if (!items.length) return <p>No work sets in this range.</p>;
  return (
    <div className="scroll">
      {items.map(([label, n]) => (
        <div className="bar" key={label}>
          <em>{label}</em>
          <div>
            <div style={{ width: (n / max) * 100 + "%" }} />
          </div>
          {n}
        </div>
      ))}
    </div>
  );
});
type Props = { data: Journal; store: Store };
export function Progress({ data, store }: Props) {
  const today = useToday();
  const [range, select] = useState<RangeName>("Month");
  const [tab, view] = useState("Training");
  const tools = (["myRecords", "levels", "calculator"] as const).filter((k) =>
    visible(data, k),
  );
  const [choice, change] = useState<(typeof tools)[number]>("myRecords");
  const tool = tools.includes(choice) ? choice : tools[0];
  const prs = tab === "PRs" && !!tool;
  const [id, pick] = useState("");
  const [measure, metric] = useState<"volume" | "reps" | "sets">("volume");
  const [estimate, setEstimate] = useState(false);
  const [unit, group] = useState<"Week" | "Month">("Week");
  const [sport, chooseSport] = useState("");
  const training = tab !== "Body weight" && !prs;
  const from = periodStart(range, today);
  const { rows, sessions, cardio, sports, gymRows, names, weighted, groups } =
    useMemo(() => {
      const rows = training ? activity(data.history, range, today) : [];
      const sessions = rows.map((r) => r.session);
      const gymRows = rows.filter((r) =>
        r.sets.some((s) => s.block.kind !== "Cardio"),
      );
      const muscleCounts = new Map<string, number>();
      const sets = rows.flatMap((r) =>
        r.sets.map((s) => ({ ...s, day: r.day })),
      );
      const cardio = sets.filter((s) => s.block.kind === "Cardio");
      const sports = [...new Set(cardio.map((s) => s.block.name))];
      const weighted = sets.filter((s) => s.block.kind === "Weighted");
      const names = new Map(weighted.map((s) => [s.block.id, s.block.name]));
      for (const { block } of sets)
        if (block.kind !== "Cardio")
          muscleCounts.set(
            block.group,
            (muscleCounts.get(block.group) ?? 0) + 1,
          );
      const groups = [...muscleCounts].sort((a, b) => b[1] - a[1]);
      return {
        rows,
        sessions,
        cardio,
        sports,
        gymRows,
        names,
        weighted,
        groups,
      };
    }, [training, data.history, range, today]);
  const selected = sports.includes(sport) ? sport : "";
  const cardioPoints = useMemo(
    () =>
      cardio
        .filter((s) => !selected || s.block.name === selected)
        .map((s) => [s.day, Number(s.entry.first.replace(",", "."))] as const),
    [cardio, selected],
  );
  const current = names.has(id) ? id : weighted[0]?.block.id;
  const sessionStats = useMemo(
    () => gymRows.map((r) => ({ day: r.day, summary: totals([r.session]) })),
    [gymRows],
  );
  const trend = useMemo(
    () =>
      sessionStats.map(({ day, summary }): Point => [
        day,
        measure === "volume"
          ? displayWeight(summary.volume, data.unit)
          : summary[measure],
      ]),
    [measure, sessionStats, data.unit],
  );
  const points = useMemo(
    () =>
      weighted
        .filter((s) => s.block.id === current)
        .flatMap((s): Point[] => {
          const load = loadKg(s.entry);
          const value = estimate
            ? estimatedMax(load, Number(s.entry.second))
            : load;
          return value === null
            ? []
            : [[s.day, displayWeight(value, data.unit)]];
        }),
    [weighted, current, estimate, data.unit],
  );
  const periods = useMemo(() => {
    if (!rows.length) return [];
    const counts = new Map(groupRows(rows, unit));

    const periods: Point[] = [];
    for (
      let key = periodStart(unit, from || rows[0]?.day || today);
      key <= today;
    ) {
      const label = unit === "Week" ? key : key.slice(0, 7);
      periods.push([label, counts.get(label) ?? 0]);
      key =
        unit === "Week" ? offset(key, 7) : offset(key, 32).slice(0, 7) + "-01";
    }
    return periods.reverse();
  }, [rows, unit, from, today]);
  return (
    <>
      <small>OUTLIFT</small>
      <h2>Progress</h2>
      <nav>
        {["Training", ...(tools.length ? ["PRs"] : []), "Body weight"].map(
          (t) => (
            <button
              className={tab === t ? "active" : ""}
              key={t}
              onClick={() => view(t)}
            >
              {t}
            </button>
          ),
        )}
      </nav>
      {prs && tools.length > 1 && (
        <div className="range strengthTabs">
          {tools.map((k) => (
            <button key={k} aria-pressed={tool === k} onClick={() => change(k)}>
              {k === "calculator" ? "Calculator" : labels[k]}
            </button>
          ))}
        </div>
      )}
      {(!prs || tool === "myRecords") && (
        <>
          <div className="range">
            {ranges.map((r) => (
              <button
                key={r}
                aria-pressed={r === range}
                onClick={() => select(r)}
              >
                {r === "All" ? "All time" : r}
              </button>
            ))}
          </div>
          <em>
            {from ? dateOf(from).toLocaleDateString() : "First entry"} –{" "}
            {dateOf(today).toLocaleDateString()}
          </em>
        </>
      )}
      {tab === "Body weight" ? (
        <Weight data={data} store={store} from={from} today={today} />
      ) : prs && tool !== "myRecords" ? (
        <Strength
          key={tool}
          calculator={tool === "calculator"}
          data={data}
          today={today}
          store={store}
          Plot={Plot}
        />
      ) : prs ? (
        <div className="cards charts">
          <Records history={data.history} from={from} today={today} />
        </div>
      ) : (
        <>
          <div className="cards charts">
            <Metrics sessions={sessions} />
            {available(data) && visible(data, "steps") && (
              <Steps data={data} store={store} today={today} from={from} />
            )}
            <Insights data={data} today={today} from={from} Plot={Plot} />
            {cardio.length > 0 && (
              <section className="panel trend">
                <div className="heading">
                  <h3>Activities</h3>
                  <select
                    aria-label="Activity trend"
                    value={selected}
                    onChange={(e) => chooseSport(e.target.value)}
                  >
                    <option value="">All cardio</option>
                    {sports.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <Plot
                  key={range + selected + cardio.length}
                  units="min"
                  points={cardioPoints}
                />
              </section>
            )}
            {gymRows.length > 0 && (
              <section className="panel trend">
                <div className="heading">
                  <h3>Session trend</h3>
                  <select
                    aria-label="Trend metric"
                    value={measure}
                    onChange={(e) => metric(e.target.value as typeof measure)}
                  >
                    <option value="volume">Volume</option>
                    <option value="reps">Reps</option>
                    <option value="sets">Sets</option>
                  </select>
                </div>
                <Plot
                  key={range + measure + rows.length}
                  units={measure === "volume" ? data.unit : measure}
                  points={trend}
                />
              </section>
            )}
            <section className="panel">
              <div className="heading">
                <h3>{rows.length} workouts</h3>
                <select
                  aria-label="Group workouts"
                  value={unit}
                  onChange={(e) => group(e.target.value as typeof unit)}
                >
                  <option value="Week">Weekly</option>
                  <option value="Month">Monthly</option>
                </select>
              </div>
              {rows.length ? (
                <Bars items={periods} />
              ) : (
                <p>Finish a workout with a work set to see your activity.</p>
              )}
            </section>
            {(gymRows.length > 0 || !rows.length) && (
              <>
                <section className="panel">
                  <h3>Strength trend</h3>
                  {names.size ? (
                    <>
                      <select
                        aria-label="Exercise trend"
                        value={current}
                        onChange={(e) => pick(e.target.value)}
                      >
                        {[...names].map(([key, name]) => (
                          <option key={key} value={key}>
                            {name}
                          </option>
                        ))}
                      </select>
                      <nav>
                        <button
                          aria-pressed={!estimate}
                          onClick={() => setEstimate(false)}
                        >
                          Working {data.unit}
                        </button>
                        <button
                          aria-pressed={estimate}
                          onClick={() => setEstimate(true)}
                        >
                          Est. 1RM
                        </button>
                      </nav>
                      <em>
                        {estimate
                          ? "Single reps use the logged weight. Sets of 2–12 use Epley."
                          : "Weight per completed work set, in order"}
                      </em>
                      <Plot
                        key={range + current + estimate}
                        points={points}
                        units={data.unit}
                      />
                    </>
                  ) : (
                    <p>Log a weighted exercise to see your working weights.</p>
                  )}
                </section>
                <section className="panel">
                  <h3>Sets by muscle group</h3>
                  <MuscleChart groups={groups} />
                  {!groups.length && <p>No work sets in this range.</p>}
                  <em>Warm-ups and incomplete sets excluded.</em>
                </section>
                <em>
                  Volume uses the load entered per set. Est. 1RM is a
                  projection, not a target.
                </em>
              </>
            )}
          </div>
        </>
      )}
    </>
  );
}
function Weight({
  data,
  store,
  today,
  from,
}: Props & { today: string; from: string }) {
  const [date, choose] = useState(today);
  const [kg, type] = useState("");
  const [message, report] = useState("");
  const [busy, lock] = useState(false);
  const points = Object.entries(data.weights)
    .filter(([key]) => key >= from && key <= today)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => [key, displayWeight(value, data.unit)] as const);
  async function save(key: string, remove = false) {
    const weights = { ...data.weights };
    if (remove) {
      if (!confirm("Delete the weight entry for " + key + "?")) return;
      delete weights[key];
    } else {
      const n = Number(kg.replace(",", "."));
      if (
        !key ||
        key > today ||
        !/^\d+([.,]\d+)?$/.test(kg) ||
        !Number.isFinite(n) ||
        n <= 0
      ) {
        report("Enter a date through today and a positive weight.");
        return;
      }
      if (weights[key] && !confirm("Replace the entry for " + key + "?"))
        return;
      weights[key] = toKg(n, data.unit);
    }
    lock(true);
    try {
      await store.save(data, { ...data, weights });
      type("");
      report(
        remove
          ? "Entry deleted."
          : key < from
            ? "Saved outside this range."
            : "Entry saved.",
      );
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <fieldset disabled={busy} className="logger">
      <div className="cards charts">
        <section className="panel">
          <h3>Body weight · optional</h3>
          <label>
            Entry date
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => choose(e.target.value)}
            />
          </label>
          <label>
            Weight in {data.unit}
            <input
              inputMode="decimal"
              value={kg}
              placeholder={String(
                data.weights[date]
                  ? displayWeight(data.weights[date], data.unit)
                  : data.unit,
              )}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <button className="primary" onClick={() => save(date)}>
            Save weight
          </button>
          <em role="status">{message}</em>
        </section>
        <section className="panel">
          <h3>Weight log</h3>
          <Plot key={from + points.length} points={points} units={data.unit} />
          <div className="scroll">
            {[...points].reverse().map(([key, value]) => (
              <article key={key}>
                <span>
                  {key} · {value} {data.unit}
                </span>
                <button
                  aria-label={"Delete " + key}
                  onClick={() => save(key, true)}
                >
                  <Trash2 />
                </button>
              </article>
            ))}
          </div>
        </section>
      </div>
    </fieldset>
  );
}
