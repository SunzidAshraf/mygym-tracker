import { download as saveFile, android, motion } from "./steps";
import { createPortal } from "react-dom";
import { useState, useRef, useEffect, useMemo } from "react";
import type { Journal } from "./data";
import { visible, labels } from "./extras";
import { dateOf } from "./calendar";
import { exerciseSeries, heatDays, monthly, months } from "./reports";
import { displayWeight } from "./units";
import { kg } from "./stats";
import {
  ChevronDown,
  CalendarRange,
  ChartNoAxesCombined,
  FileDown,
} from "lucide-react";
import type { ComponentType } from "react";
type Input = { data: Journal; today: string };
type Chart = ComponentType<{
  points: (readonly [string, number])[];
  units: string;
}>;
export function Insights({
  data,
  today,
  from,
  Plot,
}: Input & { from: string; Plot: Chart }) {
  const [open, show] = useState("");
  const tools = (["heatmap", "analytics", "reports"] as const).filter((k) =>
    visible(data, k),
  );
  if (!tools.length) return null;
  return (
    <div className="insights panel">
      {tools.map((k) => {
        const Icon =
          k === "heatmap"
            ? CalendarRange
            : k === "analytics"
              ? ChartNoAxesCombined
              : FileDown;
        return (
          <div key={k}>
            <button
              className="insightLink"
              aria-expanded={open === k}
              onClick={() => show(open === k ? "" : k)}
            >
              <Icon />
              {labels[k]}
              <ChevronDown />
            </button>
            {open === k && (
              <div className="insightBody">
                {k === "heatmap" ? (
                  <Heatmap data={data} today={today} />
                ) : k === "analytics" ? (
                  <Exercises
                    data={data}
                    today={today}
                    from={from}
                    Plot={Plot}
                  />
                ) : (
                  <Report data={data} today={today} />
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
function Heatmap({ data, today }: Input) {
  const days = useMemo(
    () => heatDays(data.history, today),
    [data.history, today],
  );
  const [selected, pick] = useState(today);
  const detail = days.find((x) => x.day === selected) ?? days.at(-1)!;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = scroller.current!;
    box.scrollLeft = box.scrollWidth;
  }, []);
  return (
    <>
      <strong>
        {days.filter((d) => d.names.length).length} active days · last 53 weeks
      </strong>
      <div className="heatScroll" ref={scroller}>
        <div className="heatMonths">
          {days
            .filter((_, i) => i % 7 === 0)
            .map(({ day }, i) => (
              <span key={day}>
                {i > 0 && i < 51 && dateOf(day).getDate() <= 7
                  ? dateOf(day).toLocaleString("en", { month: "short" })
                  : ""}
              </span>
            ))}
        </div>
        <div className="heatGrid">
          {days.map(({ day, names }) => (
            <button
              key={day}
              data-level={Math.min(3, names.length)}
              aria-label={day + " · " + names.length + " sessions"}
              aria-pressed={detail.day === day}
              onClick={() => pick(day)}
            />
          ))}
        </div>
      </div>
      <em>Mon to Sun ↓ · Deeper color means more sessions.</em>
      <p aria-live="polite">
        {detail.day} · {detail.names.join(", ") || "No sessions"}
      </p>
    </>
  );
}
function Exercises({
  data,
  today,
  from,
  Plot,
}: Input & { from: string; Plot: Chart }) {
  const groups = useMemo(
    () => exerciseSeries(data.history, today, from),
    [data.history, today, from],
  );
  const [id, pick] = useState("");
  const key = groups.has(id) ? id : [...groups.keys()][0];
  const group = groups.get(key);
  if (!group) return <p>Complete a set in this range to see a trend.</p>;
  const points = group.points,
    weighted = group.kind === "Weighted",
    cardio = group.kind === "Cardio";
  const sum = points.reduce((s, p) => s + p.value, 0);
  const value = (n: number) =>
    weighted ? displayWeight(n, data.unit) : Number(n.toFixed(3));
  const units = weighted ? data.unit : cardio ? "min" : "reps";
  const best = points.reduce((a, b) => (a.value >= b.value ? a : b));
  return (
    <>
      <select
        aria-label="Analyze exercise"
        value={key}
        onChange={(e) => pick(e.target.value)}
      >
        {[...groups].map(([id, g]) => (
          <option key={id} value={id}>
            {g.name} · {g.kind}
          </option>
        ))}
      </select>
      <p>
        {points.length} sessions · {points.reduce((n, p) => n + p.sets, 0)} sets
        · {value(sum)} {units}
      </p>
      <h3>{weighted ? "Volume" : cardio ? "Minutes" : "Reps"} per session</h3>
      <Plot
        key={key + from}
        points={points.map((p) => [p.day, value(p.value)] as const)}
        units={units}
      />
      <p>
        Best · {value(best.value)} {units} on {best.day}
      </p>
      <em>Latest · {points.at(-1)!.day}</em>
    </>
  );
}
function Report({ data, today }: Input) {
  const [month, choose] = useState(today.slice(0, 7));
  const result = useMemo(
    () => monthly(data.history, month, today),
    [data.history, month, today],
  );
  const options = useMemo(
    () => months(data.history, today),
    [data.history, today],
  );
  const title = (m: string) =>
    dateOf(m + "-01").toLocaleDateString("en", {
      month: "long",
      year: "numeric",
    });
  const [error, report] = useState("");
  const [names, include] = useState(false);
  const minutes = Math.round(result.duration / 60000);
  const metrics = [
    ["Active days", String(result.days)],
    ["Training time", Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"],
    ["Gym sessions", String(result.gym)],
    ["Sports sessions", String(result.sports)],
    ["Outdoor runs", result.runKm + " km"],
    ["New records", String(result.records)],
    ["Completed sets", String(result.sets)],
    ["Volume", kg(result.volume, data.unit)],
    ...(names
      ? [
          ["Most logged", result.exercise?.[0] ?? "—"],
          ["Top muscle", result.muscle?.[0] ?? "—"],
        ]
      : []),
  ];
  async function download() {
    try {
      const c = document.createElement("canvas");
      c.width = 1080;
      c.height = 1350;
      const ctx = c.getContext("2d");
      if (!ctx) throw Error();
      const accent =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--art")
          .trim() || "#b9ff39";
      ctx.fillStyle = "#111314";
      ctx.fillRect(0, 0, c.width, c.height);
      function text(
        value: string,
        x: number,
        y: number,
        size: number,
        color = "#fff",
        width = 935,
      ) {
        ctx!.fillStyle = color;
        ctx!.font = "bold " + size + "px Arial";
        ctx!.fillText(value, x, y, width);
      }
      text(
        "OUTLIFT   /   " + (data.mode === "demo" ? "DEMO" : "MONTHLY REPORT"),
        72,
        100,
        34,
        accent,
      );
      text(title(month), 72, 210, 82);
      text(result.sessions + " sessions", 72, 336, 90, accent);
      metrics.forEach(([key, v], i) => {
        const x = 72 + (i % 2) * 482,
          y = 465 + Math.floor(i / 2) * 154;
        text(key, x, y, 34, "#bdc6c6");
        text(v, x, y + 66, 50, "white", 445);
      });
      text("Completed work only   /   " + month, 72, 1280, 30, "#bdc6c6");
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = "outlift-" + month + ".png";
      await saveFile(a);
    } catch {
      report("Image export unavailable. Try Print instead.");
    }
  }
  const card = (
    <div className="reportCard">
      <small>
        OUTLIFT · {data.mode === "demo" ? "DEMO" : "MONTHLY REPORT"}
      </small>
      <h2>{title(month)}</h2>
      <strong>{result.sessions} sessions</strong>
      <dl>
        {metrics.map(([key, v]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
  return (
    <>
      <label>
        Report month
        <select value={month} onChange={(e) => choose(e.target.value)}>
          {options.map((m) => (
            <option key={m} value={m}>
              {title(m)}
            </option>
          ))}
        </select>
      </label>
      {!result.sessions ? (
        <p>No counted sessions for this month.</p>
      ) : (
        <>
          {card}
          {createPortal(
            <div className="onlyReport">{card}</div>,
            document.body,
          )}
          <label className="includeNames">
            <input
              type="checkbox"
              checked={names}
              onChange={(e) => include(e.target.checked)}
            />
            Include exercise and muscle names
          </label>
          <button onClick={download}>Download image</button>
          <button
            onClick={() =>
              android
                ? void motion.print().catch((e) => report(String(e)))
                : window.print()
            }
          >
            Print / Save PDF
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </>
  );
}
