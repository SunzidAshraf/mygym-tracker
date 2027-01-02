import { useEffect, useState, useMemo } from "react";
import { localDate } from "./calendar";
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
  return (
    data.mode === "personal" && (android || !!data.stepDays || !!data.walks)
  );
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
  const [minutes, limit] = useState(60);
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
        const result = await motion.read(compact ? { day: today } : undefined);
        if (!gone) update(result);
      } catch {
        if (!gone) say("Could not read the phone counter.");
      }
    }
    void refresh();
    const timer = phone?.running ? setInterval(refresh, 10000) : undefined;
    document.addEventListener("visibilitychange", refresh);
    return () => {
      gone = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [!!phone?.running, compact, today]);
  const [showWalks, expandWalks] = useState(false);
  const [showDays, expandDays] = useState(false);
  const walks = useMemo(
    () =>
      compact
        ? []
        : Object.values({ ...data.walks, ...phone?.walks })
            .filter((w) => {
              const day = localDate(new Date(w.start));
              return day >= from && day <= today;
            })
            .sort((a, b) => b.start - a.start),
    [data.walks, phone?.walks, today, from, compact],
  );
  const days = useMemo(() => {
    if (!compact) return combine(data.stepDays, phone?.days);
    const saved = data.stepDays?.[today];
    return combine(saved ? { [today]: saved } : {}, phone?.days);
  }, [data.stepDays, phone?.days, compact, today]);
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
      await motion.track({
        mode,
        minutes,
        requiresRunning: phone?.running && mode !== "stop",
      });
      await new Promise((resolve) => setTimeout(resolve, 300));
      update(await motion.read(compact ? { day: today } : undefined));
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
              {!phone.running ? (
                <label>
                  Tracking limit
                  <select
                    value={minutes}
                    onChange={(e) => limit(+e.target.value)}
                  >
                    {[30, 60, 120, 240].map((n) => (
                      <option key={n} value={n}>
                        {n} minutes
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                phone.remaining != null && (
                  <em>Up to {Math.ceil(phone.remaining / 60000)} min left</em>
                )
              )}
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
                Stops after 10 minutes without steps or at your time limit.
                Start manually after reboot. GPS uses more battery. No route is
                stored.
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
        <details onToggle={(e) => expandWalks(e.currentTarget.open)}>
          <summary>Walks · {walks.length}</summary>
          <p>
            One entry per tracking session. Pace includes pauses. GPS metres
            cover only GPS segments.
          </p>
          {!walks.length && <em>No walks in this range.</em>}
          <div className="stepHistory">
            {showWalks &&
              walks.map((w) => {
                const metres = cm
                  ? (w.steps * cm) / 100
                  : w.gpsSteps === w.steps
                    ? w.metres
                    : 0;
                const pace = metres
                  ? Math.round((w.seconds * 1000) / metres)
                  : 0;
                const clock = (s: number) =>
                  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
                return (
                  <div key={w.start}>
                    <b>{new Date(w.start).toLocaleString()}</b>
                    <em>
                      {w.steps} steps · {clock(w.seconds)} min
                    </em>
                    {cm && <em>{km(metres)} estimated</em>}
                    {w.metres > 0 && <em>{km(w.metres)} GPS</em>}
                    {pace > 0 ? (
                      <em>
                        {clock(pace)} / km {cm ? "estimated" : "GPS"}
                      </em>
                    ) : (
                      <em>Calibrate step length for pace.</em>
                    )}
                  </div>
                );
              })}
          </div>
        </details>
      )}
      {!compact && (
        <details onToggle={(e) => expandDays(e.currentTarget.open)}>
          <summary>History · {total.toLocaleString()} steps</summary>
          {cm && (
            <p>{distance(total, cm).toFixed(2)} km estimated in this range</p>
          )}
          {!entries.length && <p>No recorded steps in this range.</p>}
          <div className="stepHistory">
            {showDays &&
              entries.map(([date, d]) => (
                <div key={date}>
                  <b>
                    {date} · {d.steps.toLocaleString()}
                  </b>
                  <progress value={d.steps} max={max} aria-label={date} />
                  <em>
                    {cm &&
                      distance(d.steps, cm).toFixed(2) + " km estimated · "}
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
