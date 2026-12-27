import type { Block, Session } from "./session";
export const plateSizes = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25],
  lb: [45, 35, 25, 10, 5, 2.5],
};
// Calculate one side in quarters. Find the fewest plates, preferring large plates on ties.
export function loadBar(total: number, bar: number, available: number[]) {
  if (
    !Number.isFinite(total) ||
    !Number.isFinite(bar) ||
    total <= 0 ||
    total > 10000 ||
    bar < 0 ||
    total < bar
  )
    return null;
  const target = Math.round((total - bar) * 2);
  if (Math.abs(target - (total - bar) * 2) > 1e-8) return null;
  const count = new Array<number>(target + 1).fill(Infinity);
  const choice = new Array<number>(target + 1);
  const plates = [...available].sort((a, b) => b - a);
  count[0] = 0;
  for (let n = 1; n <= target; n++) {
    for (const size of plates) {
      const rest = n - size * 4;
      if (rest >= 0 && count[rest] + 1 < count[n]) {
        choice[n] = size;
        count[n] = count[rest] + 1;
      }
    }
  }
  if (!Number.isFinite(count[target])) return null;
  const result = new Map<number, number>();
  for (let left = target; left > 0;) {
    const size = choice[left];
    result.set(size, (result.get(size) ?? 0) + 1);
    left -= size * 4;
  }
  return [...result];
}

export function updateBlock(
  s: Session,
  i: number,
  change: (block: Block) => void,
  auto: boolean,
  now: number,
  exerciseSeconds?: number,
) {
  const b = s.blocks[i];
  const before = new Map(b.sets.map((x) => [x.id, { ...x }]));
  change(b);
  if (b.sets.length < before.size) {
    const current = new Set(b.sets.map((x) => x.id));
    const entries = [...before.values()];
    const index = entries.findIndex((x) => !current.has(x.id));
    s.removed = { type: "set", blockId: b.id, index, item: entries[index] };
  }
  const checked = b.sets.findIndex(
    (x) => x.completed && before.get(x.id)?.completed === false,
  );
  if (checked < 0) return;
  const row = b.sets[checked],
    next = b.sets[checked + 1];
  // Only suggest a repeat in an untouched work row. Never mark it complete.
  if (
    row.type === "Work" &&
    next?.type === "Work" &&
    !next.completed &&
    !next.first &&
    !next.second
  ) {
    next.first = row.first;
    next.second = row.second;
    next.unit = row.unit;
  }
  if (auto) {
    const seconds = s.timer.seconds ?? 90;
    const left = (exerciseSeconds ?? seconds) * 1000;
    s.timer = { seconds, exerciseSeconds, left, deadline: now + left };
  }
}
export function removeBlock(s: Session, index: number) {
  const item = s.blocks[index];
  const next = s.blocks[index + 1];
  s.removed = {
    type: "exercise",
    item,
    index,
    previous: s.blocks[index - 1]?.id,
    linkedNext: next?.linked ? next.id : undefined,
  };
  s.blocks.splice(index, 1);
  if (next) next.linked = false;
}
export function undoRemoval(s: Session) {
  const r = s.removed;
  if (!r) return;
  if (r.type === "set") {
    const block = s.blocks.find((b) => b.id === r.blockId);
    if (!block) return;
    block.sets.splice(r.index, 0, r.item);
  } else {
    if (r.replacement) {
      const swapped = s.blocks.findIndex((x) => x.id === r.replacement);
      if (swapped >= 0) {
        s.blocks.splice(swapped, 1);
        if (s.blocks[swapped]) s.blocks[swapped].linked = false;
      }
    }
    const index = Math.min(r.index, s.blocks.length);
    const next = s.blocks[index];
    if (next) next.linked = next.id === r.linkedNext;
    r.item.linked =
      r.item.linked && index > 0 && s.blocks[index - 1]?.id === r.previous;
    s.blocks.splice(index, 0, r.item);
  }
  delete s.removed;
}
