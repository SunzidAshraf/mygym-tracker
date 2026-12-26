import { test, expect } from "vitest";
import { starter, validate } from "./data";
import { start, session } from "./session";
import {
  loadBar,
  plateSizes,
  removeBlock,
  undoRemoval,
  updateBlock,
} from "./training";
test("per-side exact loads with available pairs and a custom bar", () => {
  expect(loadBar(100, 20, plateSizes.kg)).toEqual([
    [25, 1],
    [15, 1],
  ]);
  expect(loadBar(225, 45, plateSizes.lb)).toEqual([[45, 2]]);
  expect(loadBar(62.5, 20, plateSizes.kg)).toEqual([
    [20, 1],
    [1.25, 1],
  ]);
  expect(loadBar(75, 15, [25, 15])).toEqual([[15, 2]]);
  expect(loadBar(15, 15, [])).toEqual([]);
  for (const n of [NaN, 19, 21, 60.01])
    expect(loadBar(n, 20, plateSizes.kg)).toBeNull();
});
test("version 6 import preserves active sessions, adds conservative device preferences and rejects invalid plans", () => {
  const j = starter("personal");
  const { options, ...old } = j;
  const active = start(j, j.routines[0]);
  expect(validate({ ...old, active, version: 6 }, "personal")).toEqual({
    ...j,
    active,
  });
  const r = j.routines[0];
  r.targets = {
    [r.items[0]]: {
      sets: 0,
      first: "10",
      second: "4",
      kind: "Weighted",
      unit: "kg",
    },
  };
  expect(() => validate(j, "personal")).toThrow();
});
test("repeating a work set preserves targets, units and partial entries", () => {
  const j = starter("personal"),
    s = start(j, j.routines[0]);
  const b = s.blocks[0],
    first = b.sets[0];
  Object.assign(first, { first: "50", second: "12", unit: "lb" });
  const second = { ...first, id: crypto.randomUUID(), first: "", second: "8" };
  b.sets.push(second);
  updateBlock(s, 0, (b) => (b.sets[0].completed = true), false, 1);
  expect(second.first).toBe("");
  expect(second.second).toBe("8");
  first.completed = false;
  second.second = "";
  updateBlock(s, 0, (b) => (b.sets[0].completed = true), false, 2);
  expect(second).toMatchObject({
    first: "50",
    second: "12",
    unit: "lb",
    completed: false,
  });
  expect(s.timer.deadline).toBeNull();
});
test("targets prefill without completion, undo keeps later edits and linked exercises", () => {
  const j = starter("personal"),
    r = j.routines[0];
  r.targets = {
    [r.items[0]]: {
      sets: 2,
      kind: "Weighted",
      unit: "lb",
      first: "50",
      second: "8",
    },
  };
  const s = start(j, r);
  const b = s.blocks[0];
  expect(b.sets).toHaveLength(2);
  expect(b.sets[0]).toMatchObject({
    first: "50",
    second: "8",
    unit: "lb",
    completed: false,
  });
  updateBlock(s, 0, (b) => (b.sets[0].completed = true), true, 1000);
  expect(s.timer.deadline).toBe(91000);
  updateBlock(s, 0, (b) => (b.sets[0].second = "7"), true, 4000);
  expect(s.timer.deadline).toBe(91000);
  updateBlock(s, 0, (b) => b.sets.splice(0, 1), true, 5000);
  b.sets[0].second = "9";
  undoRemoval(s);
  expect(b.sets.map((x) => x.second)).toEqual(["7", "9"]);
  s.blocks[1].linked = true;
  removeBlock(s, 0);
  expect(s.blocks[0].linked).toBe(false);
  const restored = session.parse(JSON.parse(JSON.stringify(s)));
  undoRemoval(restored);
  expect(restored.blocks[1].linked).toBe(true);
  expect(restored.blocks[0]).toEqual(b);
  expect(restored.timer.deadline).toBe(91000);
});
