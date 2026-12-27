import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { start } from "./session";
import { undoRemoval, removeBlock, updateBlock } from "./training";
test("custom automatic rest never changes the general timer", () => {
  const j = starter("personal"),
    s = start(j, j.routines[0]);
  const check = (i: number, t?: number) =>
    updateBlock(
      s,
      i,
      (b) =>
        Object.assign(b.sets[0], { completed: true, first: "20", second: "5" }),
      true,
      1000,
      t,
    );
  check(0, 150);
  expect(s.timer).toMatchObject({ deadline: 151000, seconds: 90 });
  check(1);
  expect(s.timer.deadline).toBe(91000);
});
test("undoing a replacement restores the original block after reload", () => {
  const j = starter("personal"),
    s = start(j, j.routines[0]);
  const before = structuredClone(s.blocks);
  const sub = start(j, j.routines[1]).blocks[0];
  removeBlock(s, 0);
  s.blocks.unshift(sub);
  if (s.removed?.type === "exercise") s.removed.replacement = sub.id;
  const saved = validate({ ...j, active: s }, "personal").active!;
  undoRemoval(saved);
  expect(saved.blocks).toEqual(before);
});
