import { useEffect, useState } from "react";
import { Footprints } from "lucide-react";
import type { Journal, Store } from "./data";
import {
  android,
  motion,
  combine,
  distance,
  calibration,
  type Mode,
  type Motion,
} from "./steps";
import "./steps.css";

export function available(data: Journal) {
  return data.mode === "personal" && (android || !!data.stepDays);
}
const km = (m: number) => (m / 1000).toFixed(2) + " km";
export function Steps({
  data,
  store,
  today,
  compact = false,
  from = "",
}: {
  data: Journal;
  store: Store;
  today: string;
  compact?: boolean;
  from?: string;
}) {
  const [phone, update] = useState<Motion>();
  const [message, say] = useState("");
  const [goal, setGoal] = useState(String(data.stepGoal ?? 10000));
  const [length, setLength] = useState(String(data.stepLength ?? ""));
  const [course, measure] = useState(""),
    [count, setCount] = useState("");
  const [busy, lock] = useState(false);
  const [comparison, setComparison] = useState<{
    day: string;
    steps: number;
  }>();
  useEffect(() => {
    if (!android) return;
    let gone = false;
    async function refresh() {
      if (document.hidden) return;
      try {
        const result = await motion.read();
        if (!gone) update(result);
      } catch {
        if (!gone) say("Could not read the phone counter.");
      }
    }
    void refresh();
    const timer = setInterval(refresh, 3000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const days = combine(data.stepDays, phone?.days);
  const steps = days[today]?.steps ?? 0,
    target = data.stepGoal ?? 10000;
  const entries = Object.entries(days)
    .filter(([d]) => d >= from && d <= today)
    .sort(([a], [b]) => b.localeCompare(a));
  const total = entries.reduce((sum, [, day]) => sum + day.steps, 0);
  const max = Math.max(1, ...entries.map(([, d]) => d.steps));
  const cm = data.stepLength;
  async function run(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  function track(mode: Mode) {
    void run(async () => {
      await motion.track({ mode });
      await new Promise((resolve) => setTimeout(resolve, 300));
      update(await motion.read());
    });
  }
  function save() {
    void run(async () => {
      if (!/^\d{1,6}$/.test(goal) || +goal < 1)
        throw Error("Enter a positive whole step goal.");
      if (length && (!/^\d+$/.test(length) || +length < 10 || +length > 200))
        throw Error("Step length must be 10–200 cm.");
      await store.save(data, {
        ...data,
        stepGoal: +goal,
        stepLength: length ? +length : undefined,
      });
      say("Preferences saved.");
    });
  }
  const suggestion = calibration(Number(course.replace(",", ".")), +count);
  return (
    <section className="panel stepPanel">
      <h3>
        <Footprints /> Daily steps
      </h3>
      <div className="stepTotal">
        <strong>{steps.toLocaleString()}</strong> / {target.toLocaleString()}
      </div>
      <progress
        aria-label="Daily step goal"
        max={target}
        value={Math.min(target, steps)}
      />
      <em>
        {steps >= target
          ? "Goal reached"
          : (target - steps).toLocaleString() + " left"}{" "}
        ·{" "}
        {cm
          ? distance(steps, cm).toFixed(2) + " km estimated"
          : "Set step length for distance"}
      </em>
      {android && (
        <p>
          {!phone
            ? "Checking sensor…"
            : !phone.supported
              ? "Hardware step counter unavailable."
              : phone.gps
                ? "GPS walk · " + km(phone.walkMetres)
                : phone.running
                  ? phone.ready
                    ? "Counting steps"
                    : "Waiting for sensor baseline"
                  : "Tracking off"}
          {phone?.warning && " · " + phone.warning}
        </p>
      )}
      <details open={!compact}>
        <summary>
          {compact ? "Tracking & distance" : "Tracking controls"}
        </summary>
        <fieldset disabled={busy}>
          {phone?.supported && (
            <>
              <button
                className={phone.running ? "" : "primary"}
                onClick={() => track(phone.running ? "stop" : "count")}
              >
                {phone.running ? "Stop all tracking" : "Start step counter"}
              </button>
              {phone.running && (
                <button onClick={() => track(phone.gps ? "count" : "gps")}>
                  {phone.gps ? "End GPS walk" : "Start GPS walk"}
                </button>
              )}
              <p>
                Counts from the first sensor reading until stopped. Android may
                interrupt tracking. Restart after reboot. GPS walks use precise
                location and more battery. Only totals are stored.
              </p>
            </>
          )}
          {android && (
            <p>
              GPS walks today · {km(days[today]?.metres ?? 0)}
              <em>
                Separate from the daily estimate. Poor signals or short walks
                can miss distance.
              </em>
            </p>
          )}
          {phone?.health && (
            <>
              <button
                onClick={() =>
                  run(async () =>
                    setComparison({ day: today, ...(await motion.compare()) }),
                  )
                }
              >
                Compare with Health Connect
              </button>
              <em>Read today’s total once. It won’t be added to your steps.</em>
              {comparison?.day === today && (
                <p>
                  Health Connect · {comparison.steps.toLocaleString()} steps
                </p>
              )}
            </>
          )}
          {!android && (
            <p>
              Imported history only. Automatic tracking requires the Outlift
              Android app.
            </p>
          )}
          <div className="stepFields">
            <label>
              Daily goal
              <input
                inputMode="numeric"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
              />
            </label>
            <label>
              Step length (cm)
              <input
                placeholder="Optional"
                inputMode="numeric"
                value={length}
                onChange={(e) => setLength(e.target.value)}
              />
            </label>
          </div>
          <details>
            <summary>Calibrate step length</summary>
            <p>
              Walk a measured path at your usual pace. Count every footfall.
              This estimate applies to all days.
            </p>
            <div className="stepFields">
              <label>
                Metres
                <input
                  inputMode="decimal"
                  value={course}
                  onChange={(e) => measure(e.target.value)}
                />
              </label>
              <label>
                Steps counted
                <input
                  inputMode="numeric"
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                />
              </label>
            </div>
            {suggestion ? (
              <button onClick={() => setLength(String(suggestion))}>
                Use {suggestion} cm
              </button>
            ) : (
              <em>Enter distance and steps to calculate.</em>
            )}
          </details>
          <button onClick={save}>Save preferences</button>
        </fieldset>
      </details>
      {message && <p role="status">{message}</p>}
      {!compact && (
        <details>
          <summary>History · {total.toLocaleString()} steps</summary>
          {cm && (
            <p>{distance(total, cm).toFixed(2)} km estimated in this range</p>
          )}
          {!entries.length && <p>No recorded steps in this range.</p>}
          <div className="stepHistory">
            {entries.map(([date, d]) => (
              <div key={date}>
                <b>
                  {date} · {d.steps.toLocaleString()}
                </b>
                <progress value={d.steps} max={max} aria-label={date} />
                <em>
                  {cm && distance(d.steps, cm).toFixed(2) + " km estimated · "}
                  GPS {km(d.metres)}
                </em>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
