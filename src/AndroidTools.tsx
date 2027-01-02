import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { Store, Journal } from "./data";
import { localDate } from "./calendar";
import { withSteps } from "./steps";

export function DailyCopy({
  store,
  sessions,
}: {
  store: Store;
  sessions: number;
}) {
  const [failed, set] = useState(false);
  useEffect(() => {
    let last = "";
    async function snapshot() {
      const day = localDate();
      if (document.hidden || last === day) return;
      last = day;
      try {
        const journal = await store.read();
        if (
          journal.history.length ||
          journal.active ||
          journal.exercises.length
        ) {
          await store.snapshot(day, await withSteps(journal));
        }
        set(false);
      } catch {
        last = "";
        set(true);
      }
    }
    void snapshot();
    document.addEventListener("visibilitychange", snapshot);
    return () => document.removeEventListener("visibilitychange", snapshot);
  }, [store, sessions]);
  return failed ? (
    <p role="alert">Daily copy failed. Export a JSON backup in Settings.</p>
  ) : null;
}

export function DailyFiles({
  store,
  save,
}: {
  store: Store;
  save: (data: Journal, name: string) => Promise<void>;
}) {
  const dates = useLiveQuery(() => store.snapshotDates(), [store]);
  const [error, report] = useState("");
  return (
    <details>
      <summary>Automatic local backups</summary>
      <p>
        Copies stay in this app for the last three days used. Opening the
        journal or finishing a workout refreshes the day’s copy. Export a copy,
        then use Restore JSON to review it. Uninstalling deletes local copies.
      </p>
      {dates?.map((key) => (
        <button
          key={key}
          onClick={async () => {
            try {
              report("");
              await save(await store.readSnapshot(key), key + "-");
            } catch (e) {
              report(String(e));
            }
          }}
        >
          Export {key.slice(6)}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

export function UpdateCheck() {
  const [status, set] = useState("");
  const [checking, busy] = useState(false);
  const [tag, choose] = useState("");
  async function check() {
    busy(true);
    choose("");
    set("");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(
        "https://api.github.com/repos/SunzidAshraf/mygym-tracker/releases?per_page=20",
        { signal: controller.signal, credentials: "omit", cache: "no-store" },
      );
      if (!response.ok) throw Error();
      const releases = (await response.json()) as {
        tag_name: string;
        assets: { name: string }[];
      }[];
      const latest = releases.find(
        (r) =>
          /^v\d+\.\d+\.\d+(-beta\.\d+)?$/.test(r.tag_name) &&
          r.assets.some((a) => a.name.endsWith(".apk")),
      );
      if (!latest) {
        set("No Android release found.");
        return;
      }
      const available = newer(latest.tag_name);
      if (available) choose(latest.tag_name);
      set(
        available
          ? "Update available · " + latest.tag_name
          : "No newer APK found.",
      );
    } catch {
      set("Could not reach GitHub. Check your connection and try later.");
    } finally {
      clearTimeout(timeout);
      busy(false);
    }
  }
  return (
    <details>
      <summary>Android updates · 4.0 Beta 2</summary>
      <p>
        Check public GitHub releases, including betas. No journal data is sent.
      </p>
      <button disabled={checking} onClick={check}>
        {checking ? "Checking…" : "Check for updates"}
      </button>
      <p role="status">{status}</p>
      {tag && (
        <a
          href={
            "https://github.com/SunzidAshraf/mygym-tracker/releases/tag/" + tag
          }
          target="_blank"
          rel="noreferrer"
        >
          Review release
        </a>
      )}
    </details>
  );
}
export function newer(tag: string) {
  const [, major, minor, patch, beta] =
    tag.match(/^v(\d+)\.(\d+)\.(\d+)(?:-beta\.(\d+))?$/) ?? [];
  const installed = [4, 0, 0, 2];
  const found = [+major, +minor, +patch, beta === undefined ? Infinity : +beta];
  const i = found.findIndex((n, k) => n !== installed[k]);
  return i >= 0 && found[i] > installed[i];
}
