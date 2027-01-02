import { DailyCopy, DailyFiles, UpdateCheck } from "./AndroidTools";
import { android, download, withSteps, motion } from "./steps";
import { RestAlerts, TrainingOptions } from "./TrainingTools";
import { Logo, DumbbellArt } from "./Brand";
import { AppearanceSettings, ThemeProvider } from "./Appearance";
import { OfflineStatus } from "./OfflineStatus";
import { WeightUnit } from "./units";
import { Nutrition } from "./Nutrition";
import { useRef, useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  FlaskConical,
  Settings,
  Eye,
  Plus,
  ChevronRight,
  Dumbbell,
  Layers,
  Archive,
  Search,
  Download,
  Upload,
  Smartphone,
} from "lucide-react";
import {
  Store,
  weightSteps,
  validate,
  type Journal,
  type Mode,
  type Routine,
  type Exercise,
} from "./data";
import { Editor } from "./Editor";
import { Schedule } from "./Schedule";
import { History } from "./History";
import { FeatureSettings, Journals } from "./Journals";
import { visible, type JournalPage } from "./extras";
import { Home, Bottom, type Tab } from "./Home";
import { Progress } from "./Progress";
import { Workout } from "./Workout";
import { csv } from "./session";
import { equipment } from "./data";
import { deviceCopies } from "./copies";
import { matches } from "./extras";
import "./style.css";

type InstallEvent = Event & { prompt: () => Promise<void> };
let install: InstallEvent | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e as InstallEvent;
  window.dispatchEvent(new Event("mygym-install-ready"));
});
window.addEventListener("appinstalled", () => (install = undefined));

function InstallPrompt() {
  const [ready, offer] = useState(!!install);
  useEffect(() => {
    const enable = () => offer(true);
    const disable = () => offer(false);
    window.addEventListener("mygym-install-ready", enable);
    window.addEventListener("appinstalled", disable);
    return () => {
      window.removeEventListener("mygym-install-ready", enable);
      window.removeEventListener("appinstalled", disable);
    };
  }, []);
  if (!ready || !install || localStorage.getItem("mygym-install-hidden"))
    return null;
  return (
    <article>
      <button
        onClick={async () => {
          const event = install;
          install = undefined;
          offer(false);
          await event?.prompt();
        }}
      >
        <Smartphone />
        Install Outlift
      </button>
      <button
        aria-label="Dismiss install prompt"
        onClick={() => {
          localStorage.setItem("mygym-install-hidden", "1");
          offer(false);
        }}
      >
        ×
      </button>
    </article>
  );
}

function App() {
  const [mode, set] = useState<Mode | null>(() =>
    localStorage.mode === "personal" || localStorage.mode === "demo"
      ? localStorage.mode
      : null,
  );
  function choose(m: Mode | null) {
    if (m) {
      localStorage.mode = m;
      navigator.storage?.persist?.().catch(() => {});
    } else localStorage.removeItem("mode");
    set(m);
  }
  return (
    <ThemeProvider key={mode ?? "welcome"} mode={mode}>
      {mode ? (
        <Library mode={mode} leave={() => choose(null)} />
      ) : (
        <main className="welcome">
          <section className="hero">
            <Logo />
            <DumbbellArt />
          </section>
          <section className="intro">
            <small>WELCOME TO OUTLIFT</small>
            <h1>
              Your gym.
              <br />
              Your <i>journal.</i>
            </h1>
            <p>
              Log your sets and keep your training notes together, even when
              you’re offline.
            </p>
            <button className="primary" onClick={() => choose("personal")}>
              Open my journal <ArrowRight />
            </button>
            <button onClick={() => choose("demo")}>
              <FlaskConical />
              Explore demo
            </button>
            <footer>
              <ShieldCheck size={18} />
              Stored on this device · No account required
            </footer>
          </section>
        </main>
      )}
    </ThemeProvider>
  );
}

function Library({ mode, leave }: { mode: Mode; leave: () => void }) {
  const [store] = useState(() => new Store(mode, deviceCopies()));
  useEffect(() => () => store.close(), [store]);
  const [screen, go] = useState<"init" | "library" | JournalPage | Tab>("init");
  const [problem, fail] = useState("");
  const [repaired, tellRepaired] = useState(false);
  const [copy, retain] = useState<{ key: string; raw: string }>();
  useEffect(() => {
    store
      .repair()
      .then((restored) => {
        if (restored) tellRepaired(true);
        return store.recover();
      })
      .then((pending) => {
        retain(pending ?? store.isolatedCopy());
        return store.readDraft();
      })
      .then((active) => go(active ? "workout" : "home"))
      .catch((e) => fail(String(e)));
  }, [store]);
  const ready = screen !== "init";
  const base = useLiveQuery(
    () => (ready ? store.readLibrary().catch(String) : undefined),
    [store, ready],
  );
  const active = useLiveQuery(
    () => (ready ? store.readDraft().catch(String) : undefined),
    [store, ready],
  );
  const canLeave = useRef(() => true);
  const [creating, setCreating] = useState(false);
  const [settings, show] = useState(false);
  const [widgets, customize] = useState(false);
  const [editingHistory, guard] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen, settings, widgets]);
  const [routine, tab] = useState(true);
  const [archived, filter] = useState(false);
  const [query, search] = useState("");
  const [draft, edit] = useState<{ base: Journal; item: Exercise | Routine }>();
  if (typeof base === "string" || typeof active === "string")
    return (
      <main>
        Unable to load journal.{" "}
        {typeof base === "string" ? base : active?.toString()}
        <button onClick={leave}>Switch mode</button>
      </main>
    );
  if (problem)
    return (
      <main>
        {problem}
        <button onClick={leave}>Switch mode</button>
      </main>
    );
  if (!base || active === undefined) return <main>Opening journal…</main>;
  const data: Journal = { ...base, active };
  const rows =
    screen !== "library"
      ? []
      : (routine ? data.routines : data.exercises).filter(
          (x) =>
            x.archived === archived &&
            matches(
              query,
              x.name,
              "group" in x ? x.group : "",
              "group" in x && visible(data, "search")
                ? (x.equipment ?? equipment[x.name])
                : "",
            ),
        );
  if (visible(data, "favorites"))
    rows.sort(
      (a, b) =>
        Number("favorite" in b && !!b.favorite) -
        Number("favorite" in a && !!a.favorite),
    );
  function add() {
    const base = { name: "", archived: false, id: crypto.randomUUID() };
    edit({
      base: data as Journal,
      item: routine
        ? { ...base, items: [] }
        : { ...base, group: "", notes: "", kind: "Weighted" },
    });
  }
  const label = routine ? "routine" : "exercise";
  function navigate(target: Tab) {
    if (!canLeave.current()) return;
    if (
      (draft || editingHistory || creating) &&
      !confirm("Discard unsaved edits?")
    )
      return;
    setCreating(false);
    edit(undefined);
    show(false);
    customize(false);
    guard(false);
    go(target);
    window.scrollTo(0, 0);
  }
  return (
    <WeightUnit.Provider value={data.unit}>
      <main
        className="withNav"
        data-view={
          settings || widgets
            ? "settings"
            : draft || creating
              ? "editor"
              : screen
        }
      >
        {android && data.mode === "personal" && (
          <DailyCopy store={store} sessions={data.history.length} />
        )}
        <RestAlerts
          personal={data.mode === "personal"}
          active={data.active}
          options={data.options}
        />
        {repaired && (
          <section className="panel" role="status">
            <h3>Your journal is back</h3>
            <p>
              The last save was interrupted, so Outlift brought your journal
              back from its second copy. Check your latest workout.
            </p>
            <button onClick={() => tellRepaired(false)}>OK</button>
          </section>
        )}
        {copy && (
          <section className="panel" role="alert">
            <h3>Recovery copy needs review</h3>
            <p>
              The temporary edit could not be applied. Your last saved journal
              is open. Download the separate copy before dismissing it.
            </p>
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = URL.createObjectURL(
                  new Blob([copy.raw], { type: "text/plain" }),
                );
                a.download = "outlift-" + mode + "-pending.txt";
                void download(a).catch((e) => alert(String(e)));
                setTimeout(() => URL.revokeObjectURL(a.href), 60000);
              }}
            >
              Download pending edit
            </button>
            <button
              onClick={() => {
                if (
                  confirm(
                    "Discard only this recovery copy? Your saved journal will stay intact.",
                  )
                )
                  retain(store.dismissCopy(copy));
              }}
            >
              Discard pending edit
            </button>
          </section>
        )}
        {mode === "demo" && (
          <aside>
            Demo mode · Sample data{" "}
            {!draft && !editingHistory && !creating && (
              <button
                onClick={() => {
                  if (canLeave.current()) leave();
                }}
              >
                Exit demo
              </button>
            )}
          </aside>
        )}
        {screen === "home" && !settings && !widgets && <InstallPrompt />}
        {widgets ? (
          <FeatureSettings
            data={data}
            store={store}
            back={() => customize(false)}
          />
        ) : screen === "home" && !settings ? (
          <Home
            customize={() => customize(true)}
            store={store}
            data={data}
            go={go}
            settings={() => show(true)}
          />
        ) : screen === "runs" || screen === "sports" || screen === "blood" ? (
          <Journals
            key={screen}
            page={screen}
            data={data}
            store={store}
            back={() => go("home")}
            guard={guard}
          />
        ) : screen === "nutrition" ? (
          <Nutrition data={data} store={store} />
        ) : screen === "progress" ? (
          <Progress data={data} store={store} />
        ) : screen === "schedule" ? (
          <Schedule
            creating={creating}
            create={setCreating}
            data={data}
            store={store}
            back={() => go("home")}
          />
        ) : screen === "history" ? (
          <History
            resume={() => go("workout")}
            data={data}
            store={store}
            back={() => go("home")}
            guard={guard}
          />
        ) : screen === "workout" ? (
          <Workout
            canLeave={canLeave}
            creating={creating}
            create={setCreating}
            store={store}
            data={data}
            back={() => go("home")}
            library={() => go("library")}
          />
        ) : draft ? (
          <Editor {...draft} store={store} done={() => edit(undefined)} />
        ) : settings ? (
          <Preferences
            customize={() => customize(true)}
            data={data}
            store={store}
            leave={leave}
            back={() => show(false)}
          />
        ) : (
          <>
            <header>
              <div>
                <small>OUTLIFT</small>
                <h2>Library</h2>
              </div>
              <button aria-label="Settings" onClick={() => show(true)}>
                <Settings />
              </button>
            </header>
            <button className="primary" onClick={() => go("workout")}>
              <Dumbbell />
              {data.active ? "Resume workout" : "Start workout"}
            </button>
            <nav>
              {["Routines", "Exercises"].map((name, i) => (
                <button
                  key={name}
                  className={routine === (i === 0) ? "active" : ""}
                  onClick={() => {
                    tab(i === 0);
                    filter(false);
                    search("");
                  }}
                >
                  {name}
                </button>
              ))}
            </nav>
            <header>
              <label className="search">
                <Search />
                <input
                  type="search"
                  aria-label="Search"
                  placeholder={
                    !routine && visible(data, "search")
                      ? "Name, muscle or equipment"
                      : "Search " + label + "s"
                  }
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <button
                aria-label="Archived"
                aria-pressed={archived}
                onClick={() => {
                  filter(!archived);
                  search("");
                }}
              >
                <Archive />
              </button>
            </header>
            {archived && <h3>Archived</h3>}
            <div className="cards libraryRows">
              {rows.map((x) => {
                const names =
                  "items" in x
                    ? x.items
                        .map((id) => data.exercises.find((e) => e.id === id)!)
                        .filter((e) => !e.archived)
                        .map((e) => e.name)
                    : [];
                return (
                  <button
                    className="row"
                    key={x.id}
                    onClick={() => edit({ base: data, item: x })}
                  >
                    <b>{routine ? <Layers /> : <Dumbbell />}</b>
                    <span>
                      {"favorite" in x &&
                      visible(data, "favorites") &&
                      x.favorite
                        ? "★ "
                        : ""}
                      {x.name}
                      <em>
                        {"group" in x
                          ? [
                              x.group,
                              x.kind,
                              visible(data, "search") &&
                                (x.equipment ?? equipment[x.name]),
                            ]
                              .filter(Boolean)
                              .join(" · ")
                          : names.length +
                            " exercises · " +
                            (names.join(", ") || "Add exercises")}
                      </em>
                    </span>
                    <ChevronRight />
                  </button>
                );
              })}
            </div>
            {!rows.length && (
              <p>
                {query
                  ? "No matches. Try another search."
                  : archived
                    ? "Nothing archived yet."
                    : "Add your first " + label + "."}
              </p>
            )}
            <div className="dock">
              <button className="primary" onClick={add}>
                <Plus />
                New {label}
              </button>
            </div>
          </>
        )}
        <Bottom data={data} screen={screen} go={navigate} />
      </main>
    </WeightUnit.Provider>
  );
}

function Preferences({
  customize,
  data,
  store,
  leave,
  back,
}: {
  data: Journal;
  store: Store;
  leave: () => void;
  customize: () => void;
  back: () => void;
}) {
  const [message, status] = useState("");
  const [persist, set] = useState(false);
  useEffect(() => {
    navigator.storage
      ?.persisted?.()
      .then(set)
      .catch(() => {});
  }, []);
  const recovery = useLiveQuery(() => store.beforeRestore(), [store]);
  async function downloadJSON(snapshot: Journal, prefix: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "outlift-" + data.mode + "-" + prefix + Date.now() + ".json";
    await download(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  async function backup() {
    try {
      const current = await store.read();
      const snapshot = store.backup(await withSteps(current));
      await downloadJSON(snapshot, "");
      if (
        confirm(
          "Did the JSON file save successfully? Check the selected folder.",
        )
      ) {
        await store.save(current, snapshot);
        status("Backup date saved.");
      }
    } catch (e) {
      status(String(e));
    }
  }
  async function restore(file: File) {
    try {
      const next = validate(JSON.parse(await file.text()), data.mode);
      const current = await store.read();
      function describe(j: Journal) {
        return [
          j.history.length +
            " finished workouts, " +
            j.trash.length +
            " in recycle bin, " +
            j.exercises.length +
            " exercises, " +
            j.routines.length +
            " routines",
          "Active workout: " + (j.active?.name ?? "None"),
          "Step days: " + Object.keys(j.stepDays ?? {}).length,
          "Donation dates: " + j.donations.length,
          "Weight entries: " +
            Object.keys(j.weights).length +
            " · Increment: " +
            j.weightStep +
            " " +
            j.unit +
            " · Food log days: " +
            Object.keys(j.meals).length +
            " · Water log days: " +
            Object.keys(j.water).length,
        ].join("\n");
      }
      if (
        !confirm(
          [
            "Replace the entire " +
              data.mode +
              " journal, including the schedule?",
            "Current journal\n" + describe(current),
            "Backup file\n" + describe(next),
            android
              ? "Local phone step totals are retained. Overlapping dates use the higher totals."
              : "",
            "The current journal will become your local recovery copy. This replaces any earlier recovery copy.",
          ].join("\n\n"),
        )
      )
        return;
      await store.save(current, next, { keepPrevious: true });
      status("Journal restored.");
    } catch (e) {
      status(String(e));
    }
  }
  return (
    <>
      <header>
        <button aria-label="Back" onClick={back}>
          <ArrowLeft />
        </button>
        <div>
          <small>{android ? "OUTLIFT · ANDROID BETA" : "OUTLIFT 3.0.1"}</small>
          <h2>Settings</h2>
        </div>
      </header>
      <AppearanceSettings mode={data.mode} />
      <button className="row widgetEntry" onClick={customize}>
        <b>
          <Eye />
        </b>
        <span>Show or hide sections</span>
        <ChevronRight />
      </button>
      {android && data.mode === "personal" && (
        <button
          onClick={async () => {
            try {
              await motion.track({ mode: "stop" });
              status("Step and GPS tracking stopped.");
            } catch (e) {
              status(String(e));
            }
          }}
        >
          Stop step and GPS tracking
        </button>
      )}
      {android && <UpdateCheck />}
      <h3>Local backup</h3>
      {android && data.mode === "personal" && (
        <DailyFiles store={store} save={downloadJSON} />
      )}
      <p>
        Last backup ·{" "}
        {data.lastBackup ? new Date(data.lastBackup).toLocaleString() : "Never"}
      </p>
      <p>
        {android
          ? "This app has separate storage. To move your browser journal, export JSON there first."
          : "Your journal stays on this device in this browser."}{" "}
        Restore opens an Outlift JSON file locally. Backups include private
        donation dates and saved step totals. No journal data is uploaded.
      </p>
      <button className="primary" onClick={backup}>
        <Download />
        Export JSON
      </button>
      <p>
        Keep the saved file private. Clearing app or site data removes both
        journals and their local recovery copies.
      </p>
      {data.history.length > 0 && (
        <button
          onClick={async () => {
            try {
              const current = await store.read();
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([csv(current.history, current.unit)], {
                  type: "text/csv;charset=utf-8",
                }),
              );
              a.download = "outlift-" + data.mode + "-sets.csv";
              await download(a);
              setTimeout(() => URL.revokeObjectURL(a.href), 60000);
            } catch {
              status(
                "CSV export failed. Export JSON to keep a copy of the journal.",
              );
            }
          }}
        >
          <Download />
          Export finished sets CSV
        </button>
      )}
      <label className="file">
        <Upload />
        Restore JSON
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) restore(f);
          }}
        />
      </label>
      <p role="status">{message}</p>
      {recovery && (
        <section className="panel">
          <h3>Before your last restore</h3>
          <p>
            Download your previous journal and choose Restore JSON to bring it
            back. The next restore replaces this copy.
          </p>
          <button
            onClick={() => {
              try {
                void downloadJSON(recovery, "before-restore-").catch((e) =>
                  status(String(e)),
                );
              } catch (e) {
                status(String(e));
              }
            }}
          >
            <Download />
            Download previous journal
          </button>
        </section>
      )}
      <section className="panel">
        <h3>Workout settings</h3>
        <TrainingOptions data={data} store={store} />
        <label>
          Weight unit
          <select
            value={data.unit}
            onChange={async (e) => {
              try {
                await store.save(data, { ...data, unit: e.target.value });
                status("Weight unit saved.");
              } catch (e) {
                status(String(e));
              }
            }}
          >
            <option value="kg">Kilograms (kg)</option>
            <option value="lb">Pounds (lb)</option>
          </select>
        </label>
        <label>
          Weight increment
          <select
            value={data.weightStep}
            onChange={async (e) => {
              try {
                await store.save(data, {
                  ...data,
                  weightStep: Number(e.target.value),
                });
                status("Weight increment saved.");
              } catch (e) {
                status(String(e));
              }
            }}
          >
            {weightSteps.map((step) => (
              <option key={step} value={step}>
                {step} {data.unit}
              </option>
            ))}
          </select>
        </label>
        <p>Changes the + and − buttons. Recorded weights stay the same.</p>
      </section>
      {!android && <OfflineStatus active={Boolean(data.active)} />}
      <h3>Device storage</h3>
      <p>
        {android
          ? "Stored in this app on your phone. Back up before uninstalling."
          : persist
            ? "Persistent storage granted."
            : "Browser may remove local data under storage pressure."}
      </p>
      {!android && !matchMedia("(display-mode: standalone)").matches && (
        <button
          onClick={async () => {
            if (install) {
              await install.prompt();
              install = undefined;
            } else
              alert(
                "On iPhone or iPad, use Share → Add to Home Screen in Safari. On Android or desktop, look for Install or Add to Home screen in the browser menu. If unavailable, open Outlift from a bookmark.",
              );
          }}
        >
          <Smartphone />
          Add to Home screen
        </button>
      )}
      <button onClick={leave}>Switch mode</button>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
import "./dashboard.css";
import "./polish.css";
import "./theme.css";
import "./training.css";
import "./responsive.css";
import "./extras.css";
import "./release.css";
