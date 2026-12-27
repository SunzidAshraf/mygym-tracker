// A second copy of the journal, kept as plain files outside the database.
// If a phone loses power, Chrome on Android can delete the whole database at the next start.
export type Copy = { number: number; text: string };
export type Copies = {
  read: (name: string) => Promise<Copy | null>;
  write: (name: string, copy: Copy) => Promise<unknown>;
};
function checksum(bytes: Uint8Array) {
  let hash = 0x811c9dc5;
  for (const b of bytes) hash = Math.imul(hash ^ b, 0x01000193);
  return hash >>> 0;
}
// The first line holds the save number, length and checksum of the text below it.
export function pack(number: number, text: string) {
  const body = new TextEncoder().encode(text);
  const head = new TextEncoder().encode(
    [number, body.length, checksum(body)].join(" ") + "\n",
  );
  const bytes = new Uint8Array(head.length + body.length);
  bytes.set(head);
  bytes.set(body, head.length);
  return bytes;
}
export function unpack(bytes: Uint8Array): Copy | null {
  const end = bytes.subarray(0, 60).indexOf(10);
  if (end < 0) return null;
  const head = new TextDecoder().decode(bytes.subarray(0, end));
  if (!/^\d+ \d+ \d+$/.test(head)) return null;
  const [number, length, sum] = head.split(" ").map(Number);
  const body = bytes.subarray(end + 1);
  if (body.length !== length || checksum(body) !== sum) return null;
  return { number, text: new TextDecoder().decode(body) };
}
// Older browsers without private files simply work without the second copy.
export function deviceCopies(): Copies | undefined {
  if (typeof Worker === "undefined" || !navigator.storage?.getDirectory) return;
  let worker: Worker | undefined;
  let last = 0;
  const waiting = new Map<
    number,
    (data: { value?: Copy; error?: string }) => void
  >();
  function ask(name: string, save?: Copy) {
    if (!worker) {
      worker = new Worker(new URL("./copyWorker.ts", import.meta.url), {
        type: "module",
      });
      // Do not keep the app waiting when the worker cannot run.
      worker.onerror = () => {
        for (const answer of waiting.values()) answer({ error: "Unavailable" });
        waiting.clear();
      };
      worker.onmessage = (e) => {
        waiting.get(e.data.id)?.(e.data);
        waiting.delete(e.data.id);
      };
    }
    const id = ++last;
    return new Promise<Copy | null>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(Error("The second copy did not answer."));
      }, 4000);
      waiting.set(id, ({ value, error }) => {
        clearTimeout(timer);
        if (error) reject(Error(error));
        else resolve(value ?? null);
      });
      worker!.postMessage({ id, name, save });
    });
  }
  return { read: (name) => ask(name), write: ask };
}
