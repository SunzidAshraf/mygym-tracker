// Runs in a worker, because browsers only allow direct writes to private files there.
// Each name has two files that take turns, so an interrupted write never spoils both.
import { pack, unpack } from "./copies";

type Handle = {
  getSize(): number | Promise<number>;
  read(to: Uint8Array, options: { at: number }): number;
  write(from: Uint8Array, options: { at: number }): number;
  truncate(size: number): void | Promise<void>;
  flush(): void | Promise<void>;
  close(): void | Promise<void>;
};
async function use<T>(name: string, slot: number, fn: (h: Handle) => T) {
  const root = await navigator.storage.getDirectory();
  const file = await root.getFileHandle(name + "-" + slot + ".json", {
    create: true,
  });
  const handle: Handle = await (
    file as unknown as { createSyncAccessHandle(): Promise<Handle> }
  ).createSyncAccessHandle();
  try {
    return await fn(handle);
  } finally {
    await handle.close();
  }
}
const load = (name: string, slot: number) =>
  use(name, slot, async (h) => {
    const bytes = new Uint8Array(await h.getSize());
    h.read(bytes, { at: 0 });
    return unpack(bytes);
  });
async function handle(name: string, save?: { number: number; text: string }) {
  const slots = [await load(name, 0), await load(name, 1)];
  const newest = (slots[1]?.number ?? -1) > (slots[0]?.number ?? -1) ? 1 : 0;
  if (!save) return slots[newest];
  // Another tab may already have written a later save.
  if (save.number <= (slots[newest]?.number ?? -1)) return null;
  const bytes = pack(save.number, save.text);
  await use(name, slots[newest] ? 1 - newest : 0, async (h) => {
    h.write(bytes, { at: 0 });
    await h.truncate(bytes.length);
    await h.flush();
  });
  return null;
}
self.onmessage = async (e) => {
  const { id, name, save } = e.data;
  try {
    const run = () => handle(name, save);
    const value = navigator.locks
      ? await navigator.locks.request("outlift-copy-" + name, run)
      : await run();
    self.postMessage({ id, value });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
