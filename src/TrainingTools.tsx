import { android, motion } from "./steps";
import { visible } from "./extras";
import { useState, useEffect, useContext } from "react";
import { Calculator, SlidersHorizontal } from "lucide-react";
import type { Journal, Store, WorkoutOptions } from "./data";
import { plateSizes, loadBar } from "./training";
import { WeightUnit, loadText, type Unit } from "./units";
import type { Target, Session } from "./session";

export function targetText(t: Target, unit: Unit) {
  const text = [t.sets + (t.sets === 1 ? " set" : " sets")];
  if (t.kind === "Cardio") {
    if (t.first) text.push(t.first + " min");
    if (t.second) text.push(t.second + " km");
  } else {
    if (t.first)
      text.push(
        loadText(t, unit) +
          " " +
          unit +
          (t.kind === "Assisted" ? " assist" : ""),
      );
    if (t.second) text.push(t.second + " reps");
  }
  return text.join(" · ");
}

export function PlateCalculator({ initial = "" }: { initial?: string }) {
  const unit = useContext(WeightUnit);
  const sizes = plateSizes[unit];
  const [enabled, select] = useState<number[]>([...sizes]);
  const [bar, change] = useState(unit === "kg" ? "20" : "45");
  const [total, type] = useState(initial);
  const number = (s: string) =>
    /^\d{1,5}([.,]\d{1,3})?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
  const result = loadBar(number(total), number(bar), enabled);
  return (
    <details className="plates">
      <summary>
        <Calculator />
        Plate calculator
      </summary>
      <div className="toolGrid">
        <label>
          Total ({unit})
          <input
            inputMode="decimal"
            placeholder="With bar"
            value={total}
            onChange={(e) => type(e.target.value)}
          />
        </label>
        <label>
          Bar ({unit})
          <input
            inputMode="decimal"
            value={bar}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      </div>
      <em>Available sizes · assumes enough pairs</em>
      <div className="sizes">
        {sizes.map((n) => (
          <button
            type="button"
            aria-pressed={enabled.includes(n)}
            key={n}
            onClick={() =>
              select(
                enabled.includes(n)
                  ? enabled.filter((x) => x !== n)
                  : [...enabled, n],
              )
            }
          >
            {n}
          </button>
        ))}
      </div>
      <div className="plateResult" aria-live="polite">
        {!total ? (
          "Enter the total weight, including the bar."
        ) : !result ? (
          number(total) < number(bar) ? (
            "Total must be at least the bar weight."
          ) : (
            "No exact match. Check the weights and plate sizes."
          )
        ) : !result.length ? (
          "Bar only"
        ) : (
          <>
            <small>
              PER SIDE ·{" "}
              {Number(((number(total) - number(bar)) / 2).toFixed(3))} {unit}
            </small>
            <div className="rack" aria-hidden="true">
              {result.map(([weight, count]) => (
                <div
                  key={weight}
                  style={{ height: 28 + (32 * weight) / sizes[0] }}
                >
                  {weight}
                  {count > 1 && <span>×{count}</span>}
                </div>
              ))}
            </div>
            {result
              .map(([weight, count]) => count + " × " + weight + " " + unit)
              .join(" + ")}
          </>
        )}
      </div>
    </details>
  );
}

let audio: AudioContext | undefined;
function prepareSound() {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
  } catch {
    /* The visual countdown still works. */
  }
}
function beep() {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator(),
    gain = audio.createGain(),
    now = audio.currentTime;
  tone.frequency.value = 740;
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(now + 0.33);
}
export function RestAlerts({
  personal,
  active,
  options,
}: {
  personal: boolean;
  active: Session | null;
  options: WorkoutOptions;
}) {
  const deadline = active?.timer.deadline;
  useEffect(() => {
    if (android && personal)
      void motion
        .rest({
          deadline: deadline ?? 0,
          sound: options.sound,
          vibrate: options.vibrate,
        })
        .catch(() => {});
  }, [personal, deadline, options.sound, options.vibrate]);
  useEffect(() => {
    if (!options.sound) return;
    window.addEventListener("click", prepareSound, true);
    return () => window.removeEventListener("click", prepareSound, true);
  }, [options.sound]);
  useEffect(() => {
    if (!deadline || deadline <= Date.now()) return;
    const handle = setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      if (options.sound) beep();
      if (options.vibrate) navigator.vibrate?.([180, 80, 180]);
    }, deadline - Date.now());
    return () => clearTimeout(handle);
  }, [deadline, options.sound, options.vibrate]);
  return null;
}

export function useScreenAwake(enabled: boolean) {
  const [status, report] = useState("");
  useEffect(() => {
    if (!enabled) {
      report("");
      return;
    }
    let disposed = false,
      lock: WakeLockSentinel | undefined,
      requesting = false;
    async function acquire() {
      if (
        disposed ||
        document.visibilityState !== "visible" ||
        requesting ||
        (lock && !lock.released)
      )
        return;
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed) {
          await next.release();
          return;
        }
        lock = next;
        report("Screen awake");
        next.addEventListener(
          "release",
          () => {
            if (!disposed && lock === next) report("Screen lock released");
          },
          { once: true },
        );
      } catch {
        if (!disposed) report("Screen awake unavailable");
      } finally {
        requesting = false;
      }
    }
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release().catch(() => {});
    };
  }, [enabled]);
  return status;
}

export function TrainingOptions({
  data,
  store,
}: {
  data: Journal;
  store: Store;
}) {
  const [error, report] = useState("");
  const choices: [keyof WorkoutOptions, string, boolean][] = [
    ["autoRest", "Auto-start rest after each set", true],
    ["sound", "Timer sound", "AudioContext" in window],
    ["vibrate", "Timer vibration", "vibrate" in navigator],
    ["awake", "Keep workout screen awake", "wakeLock" in navigator],
  ];
  return (
    <div className="toggles">
      {choices.map(([key, title, supported]) => (
        <label key={key}>
          {title}
          {!supported && " (unavailable)"}
          <input
            type="checkbox"
            checked={data.options[key]}
            disabled={!supported && !data.options[key]}
            onChange={async (e) => {
              const value = e.target.checked;
              if (key === "sound" && value) prepareSound();
              try {
                await store.setOption(key, value);
                if (
                  android &&
                  data.mode === "personal" &&
                  value &&
                  (key === "sound" || key === "vibrate")
                ) {
                  try {
                    await motion.notices();
                  } catch (e) {
                    report(String(e));
                    return;
                  }
                }
                report("");
              } catch {
                report("Could not save preference. Try again.");
              }
            }}
          />
        </label>
      ))}
      <em>
        {android && data.mode === "personal"
          ? "Enable sound or vibration and allow notifications for background alerts. Android may delay or silence alerts."
          : "Alerts work while the app is visible. Device settings can silence them or release the screen lock."}
      </em>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function WorkoutTools({ store, data }: { store: Store; data: Journal }) {
  if (!visible(data, "tools")) return null;
  return (
    <div className="workoutTools">
      <PlateCalculator />
      <details>
        <summary>
          <SlidersHorizontal />
          Workout options
        </summary>
        <TrainingOptions data={data} store={store} />
      </details>
    </div>
  );
}
