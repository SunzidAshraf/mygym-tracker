import { cardioTotals } from "./outdoors";
import { WeightUnit } from "./units";
import { useContext, useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { dateOf } from "./calendar";
import {
  kg as formatWeight,
  description,
  personalBests,
  totals,
  type Milestone,
} from "./stats";
import type { Session } from "./session";

// Live queries supply a new history array on writes. Share the calculation
// between Home and PRs only while that snapshot is still in use.
const snapshots = new WeakMap<Session[], ReturnType<typeof personalBests>>();
export function journalRecords(history: Session[]) {
  const cached = snapshots.get(history);
  if (cached) return cached;
  const result = personalBests(history);
  snapshots.set(history, result);
  return result;
}
export function Timeline({ events }: { events: Milestone[] }) {
  const unit = useContext(WeightUnit);
  const [limit, setLimit] = useState(20);
  return (
    <>
      {events.slice(0, limit).map((e, i) => (
        <div className="record" key={i}>
          <div>
            {e.name}
            <em>{description(e, unit)}</em>
          </div>
          <time dateTime={e.day}>
            {dateOf(e.day).toLocaleDateString("en", {
              day: "numeric",
              month: "short",
              year: "2-digit",
            })}
          </time>
        </div>
      ))}
      {events.length > limit && (
        <button onClick={() => setLimit(limit + 20)}>More records</button>
      )}
    </>
  );
}
export function Metrics({ sessions }: { sessions: Session[] }) {
  const unit = useContext(WeightUnit);
  const kg = (n: number) => formatWeight(n, unit);
  const summary = useMemo(() => totals(sessions), [sessions]);
  const cardio = useMemo(() => cardioTotals(sessions), [sessions]);
  const onlyCardio = cardio.entries > 0 && summary.sets === cardio.entries;
  return (
    <section className="panel summaryGrid" aria-label="Training totals">
      {!onlyCardio && (
        <>
          <div>
            <em>Work sets</em>
            {summary.sets}
          </div>
          <div>
            <em>Total reps</em>
            {summary.reps}
          </div>
          <div>
            <em>Volume</em>
            {kg(summary.volume)}
          </div>
          <div>
            <em>Best est. 1RM</em>
            {summary.bestMax === null ? "—" : kg(summary.bestMax)}
          </div>
        </>
      )}
      {cardio.entries > 0 && (
        <>
          <div>
            <em>Cardio time</em>
            {cardio.minutes} min
          </div>
          <div>
            <em>Distance</em>
            {cardio.distances ? cardio.km + " km" : "—"}
          </div>
        </>
      )}
    </section>
  );
}
export function SessionMetrics({
  session,
  history,
}: {
  session: Session;
  history: Session[];
}) {
  // The finish screen may appear before the history subscription catches up.
  const { timeline } = useMemo(
    () =>
      personalBests([...history.filter((s) => s.id !== session.id), session]),
    [session, history],
  );
  const events = timeline.filter((e) => e.sessionId === session.id);
  return (
    <>
      <Metrics sessions={[session]} />
      {events.length > 0 && (
        <section className="panel">
          <h3>
            <Trophy />
            New PRs
          </h3>
          <Timeline events={events} />
        </section>
      )}
    </>
  );
}
function RecordMix({ events }: { events: Milestone[] }) {
  const categories = [
    ["heaviest", "Weight", "var(--accent)"],
    ["bestMax", "Est. 1RM", "var(--water)"],
    ["reps", "Reps", "light-dark(#7545ba,#c19cff)"],
    ["volume", "Volume", "light-dark(#a34b0c,#ffb978)"],
  ]
    .map(([metric, label, color]) => ({
      label,
      color,
      count: events.filter((e) => e.metric === metric).length,
    }))
    .filter((row) => row.count);
  if (categories.length < 2) return null;
  return (
    <div className="recordMix" role="group" aria-label="Record breakdown">
      <div aria-hidden="true">
        {categories.map((row) => (
          <span
            key={row.label}
            style={{ background: row.color, flex: row.count }}
          />
        ))}
      </div>
      {categories.map((row) => (
        <span key={row.label}>
          <i style={{ background: row.color }} />
          {row.label} {row.count}
        </span>
      ))}
    </div>
  );
}
export function Records({
  history,
  from,
  today,
}: {
  history: Session[];
  from: string;
  today: string;
}) {
  const unit = useContext(WeightUnit);
  const kg = (n: number) => formatWeight(n, unit);
  const [id, select] = useState("");
  const { bests, timeline } = journalRecords(history);
  const events = timeline.filter(
    (e) => e.day >= from && e.day <= today && (!id || id === e.key),
  );
  const selected = bests.find((x) => x.key === id);
  return (
    <>
      <section className="panel">
        <h3>
          <Trophy />
          Personal records
        </h3>
        {bests.length === 0 ? (
          <p>Log a work set to establish your first baseline.</p>
        ) : (
          <>
            <select
              aria-label="Record exercise"
              value={id}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">All exercises</option>
              {bests.map((x) => (
                <option key={x.key} value={x.key}>
                  {x.name} · {x.kind}
                </option>
              ))}
            </select>
            {selected ? (
              <>
                <small>ALL-TIME BESTS</small>
                {selected.heaviest !== null && (
                  <p>Heaviest · {kg(selected.heaviest)}</p>
                )}
                {selected.bestMax !== null && (
                  <p>Est. 1RM · {kg(selected.bestMax)}</p>
                )}
                {selected.volume !== null && (
                  <p>Session volume · {kg(selected.volume)}</p>
                )}
                <details>
                  <summary>Best reps</summary>
                  {Object.entries(selected.repsByKg)
                    .sort(([a], [b]) => Number(a) - Number(b))
                    .map(([load, n]) => (
                      <p key={load}>
                        {n} reps
                        {selected.kind === "Bodyweight"
                          ? ""
                          : " at " +
                            kg(Number(load)) +
                            (selected.kind === "Assisted" ? " assistance" : "")}
                      </p>
                    ))}
                </details>
              </>
            ) : (
              <em>
                Select an exercise to see all-time bests, including baselines.
              </em>
            )}
          </>
        )}
      </section>
      <section className="panel">
        <div className="heading">
          <h3>PR timeline</h3>
          {events.length > 0 && (
            <em>
              {events.length} {events.length === 1 ? "record" : "records"}
            </em>
          )}
        </div>
        <RecordMix events={events} />
        {events.length ? (
          <Timeline key={id + from} events={events} />
        ) : (
          <p>
            No new records in this range. First results and ties don’t trigger
            PRs.
          </p>
        )}
      </section>
    </>
  );
}
