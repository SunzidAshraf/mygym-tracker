import { useEffect, useState } from "react";
import { CircleCheck, RefreshCw } from "lucide-react";

// Only apply a waiting service worker from Settings, away from the logger.
export function OfflineStatus({ active }: { active: boolean }) {
  const [ready, setReady] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let alive = true;
    let registration: ServiceWorkerRegistration | undefined;
    let installing: ServiceWorker | null = null;
    function inspect() {
      if (!alive || !registration) return;
      setReady(Boolean(registration.active));
      setWaiting(registration.waiting);
      if (installing?.state === "activated") {
        setMessage("Update installed. Reopen Outlift to use it.");
      } else if (installing?.state === "redundant") {
        setMessage("Update interrupted. Try again when online.");
      }
    }
    function track() {
      installing?.removeEventListener("statechange", inspect);
      installing = registration?.installing ?? null;
      installing?.addEventListener("statechange", inspect);
      inspect();
    }
    navigator.serviceWorker.ready.then((r) => {
      if (!alive) return;
      registration = r;
      r.addEventListener("updatefound", track);
      track();
    });
    return () => {
      alive = false;
      registration?.removeEventListener("updatefound", track);
      installing?.removeEventListener("statechange", inspect);
    };
  }, []);
  async function check() {
    setBusy(true);
    try {
      const r = await navigator.serviceWorker.getRegistration();
      if (!r) throw Error();
      await r.update();
      if (r.installing?.state === "redundant") throw Error();
      setWaiting(r.waiting);
      setMessage(
        r.installing
          ? "Downloading update…"
          : r.waiting
            ? ""
            : "You’re up to date.",
      );
    } catch {
      setMessage("Could not check for updates. Try again when online.");
    } finally {
      setBusy(false);
    }
  }
  function apply() {
    if (!waiting || active) return;
    setBusy(true);
    setMessage("Applying update…");
    const onChange = () => location.reload();
    navigator.serviceWorker.addEventListener("controllerchange", onChange, {
      once: true,
    });
    waiting.postMessage({ type: "SKIP_WAITING" });
    setTimeout(() => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      setBusy(false);
      setMessage(
        "Close all Outlift tabs and reopen the app to finish updating.",
      );
    }, 8000);
  }
  return (
    <section className="panel">
      <h3>
        {ready && <CircleCheck />}
        {ready ? "Offline access ready" : "Offline access not confirmed"}
      </h3>
      {!ready && (
        <p>
          Open the published app online and wait for it to finish loading before
          going offline.
        </p>
      )}
      {waiting ? (
        <>
          <p>
            {active
              ? "Finish your workout before updating."
              : "An update is ready. Close other Outlift tabs first."}
          </p>
          <button onClick={apply} disabled={active || busy}>
            Update and reload
          </button>
        </>
      ) : (
        ready && (
          <button onClick={check} disabled={busy}>
            <RefreshCw />
            Check for updates
          </button>
        )
      )}
      {message && (!waiting || busy || message.startsWith("Close")) && (
        <em aria-live="polite">{message}</em>
      )}
    </section>
  );
}
