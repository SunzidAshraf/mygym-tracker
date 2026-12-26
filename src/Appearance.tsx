import { favicon } from "./Brand";
import {
  useState,
  useLayoutEffect,
  useEffect,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Moon,
  Sun,
  Smartphone,
  Check,
  ImagePlus,
  Palette,
  ChevronDown,
  Trash2,
} from "lucide-react";
import {
  appearance,
  colors,
  initial,
  preparePicture,
  type Appearance,
} from "./themeStore";
import type { Mode } from "./data";

const Theme = createContext({ prefs: initial, url: "" });
export function ThemeProvider({
  children,
  mode,
}: {
  children: ReactNode;
  mode: Mode | null;
}) {
  const prefs =
    useLiveQuery(() => appearance.read().catch(() => initial), []) ?? initial;
  const photo = useLiveQuery(
    () => (mode ? appearance.picture(mode).catch(() => undefined) : undefined),
    [mode],
  );
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!photo) {
      setUrl("");
      return;
    }
    const path = URL.createObjectURL(photo);
    setUrl(path);
    return () => URL.revokeObjectURL(path);
  }, [photo]);
  useLayoutEffect(() => {
    const system = matchMedia("(prefers-color-scheme: light)");
    function refresh() {
      const light =
        prefs.mode === "system" ? system.matches : prefs.mode === "light";
      const root = document.documentElement;
      root.dataset.theme = light ? "light" : "dark";
      const accent = colors[prefs.accent] ?? colors[0];
      root.style.setProperty("--art", accent[1]);
      document
        .querySelector('link[rel="icon"]')
        ?.setAttribute("href", favicon(accent[1]));
      root.style.setProperty("--accent", accent[light ? 2 : 1]);
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", light ? "#f3f5f7" : "#111314");
    }
    refresh();
    system.addEventListener("change", refresh);
    return () => system.removeEventListener("change", refresh);
  }, [prefs.mode, prefs.accent]);
  return (
    <Theme.Provider value={{ prefs, url }}>
      {url && mode && (
        <div
          className="wallpaper"
          aria-hidden="true"
          style={{
            backgroundImage: "url(" + url + ")",
            opacity: prefs.visibility / 100,
          }}
        />
      )}
      {children}
    </Theme.Provider>
  );
}
export function AppearanceSettings({ mode }: { mode: Mode }) {
  const { prefs, url } = useContext(Theme);
  const [open, toggle] = useState(false);
  const [error, report] = useState("");
  const [busy, lock] = useState(false);
  async function change(patch: Partial<Appearance>) {
    try {
      await appearance.change(patch);
      report("");
    } catch {
      report("Could not save the theme. Check available device storage.");
    }
  }
  async function picture(file?: File) {
    lock(true);
    try {
      if (file) await appearance.save(mode, await preparePicture(file));
      else await appearance.remove(mode);
      report("");
    } catch {
      report(
        "Could not update the wallpaper. Try a smaller JPEG, PNG or WebP photo and check device storage.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel appearance">
      <button
        className="appearanceToggle"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Palette />
        <span>
          Appearance
          <em>
            {prefs.mode === "system"
              ? "Phone system"
              : prefs.mode === "dark"
                ? "Dark"
                : "Light"}{" "}
            · {colors[prefs.accent][0]}
            {url ? " · Photo" : ""}
          </em>
        </span>
        <ChevronDown />
      </button>
      {open && (
        <>
          <nav aria-label="Display mode">
            {(["dark", "light", "system"] as const).map((key, i) => {
              const Icon = [Moon, Sun, Smartphone][i];
              return (
                <button
                  key={key}
                  aria-pressed={prefs.mode === key}
                  className={prefs.mode === key ? "active" : ""}
                  onClick={() => change({ mode: key })}
                >
                  <Icon />
                  {["Dark", "Light", "System"][i]}
                </button>
              );
            })}
          </nav>
          <div
            className="wallPreview"
            style={{ backgroundImage: url ? "url(" + url + ")" : undefined }}
          >
            <div style={{ opacity: url ? 1 - prefs.visibility / 100 : 0 }} />
            <section>
              <span>Outlift</span>
              <span>
                <Check />
                Saved
              </span>
            </section>
          </div>
          <div className="heading">
            <h3>Accent color</h3>
            <em>{colors[prefs.accent][0]}</em>
          </div>
          <div className="swatches">
            {colors.map(([name, dark, light], i) => (
              <button
                key={name}
                title={name}
                aria-label={name + " accent"}
                aria-pressed={prefs.accent === i}
                onClick={() => change({ accent: i })}
              >
                <span
                  style={{
                    background: "light-dark(" + light + "," + dark + ")",
                  }}
                >
                  {prefs.accent === i && <Check />}
                </span>
              </button>
            ))}
          </div>
          <h3>Wallpaper</h3>
          <p>
            Choose a photo for this journal. It stays on this device and is
            excluded from backups.
          </p>
          <label className="file">
            <ImagePlus />
            {busy ? "Updating…" : url ? "Change photo" : "Choose photo"}
            <input
              aria-label="Wallpaper photo"
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) picture(file);
              }}
            />
          </label>
          {url && (
            <>
              <label>
                Photo visibility · {prefs.visibility}%
                <input
                  type="range"
                  min="5"
                  max="25"
                  step="1"
                  value={prefs.visibility}
                  onChange={(e) =>
                    change({ visibility: Number(e.target.value) })
                  }
                />
              </label>
              <button disabled={busy} onClick={() => picture()}>
                <Trash2 />
                Remove wallpaper
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
