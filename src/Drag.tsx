import { GripVertical } from "lucide-react";
import { useEffect, useRef } from "react";
// Keep ordinary vertical scrolling everywhere except on the handle.
// Each list supplies data-sort-index on its rows and arrow buttons as a fallback.
const ceiling = 82;
export function Grip({
  name,
  move,
}: {
  name: string;
  move: (index: number) => void;
}) {
  const target = useRef<HTMLElement | null>(null);
  const held = useRef<{
    x: number;
    y: number;
    timer: number;
    moving: boolean;
  } | null>(null);
  function clear() {
    target.current?.classList.remove("dropHere");
    target.current = null;
  }
  // The sticky buttons and navigation cover the lowest rows, so the usable area ends above them.
  function floor() {
    let end = window.innerHeight;
    for (const bar of document.querySelectorAll(".dock, nav.bottom")) {
      const { top } = bar.getBoundingClientRect();
      if (top > 200) end = Math.min(end, top);
    }
    return end;
  }
  // Pick the row nearest to the finger. Moving sideways out of the list cancels.
  function aim(handle: HTMLElement) {
    clear();
    const list = handle.closest("[data-sort-list]")!;
    const { left, right } = list.getBoundingClientRect();
    const { x } = held.current!;
    if (x < left || x > right) return;
    const y = Math.max(ceiling, Math.min(held.current!.y, floor() - 4));
    let nearest = Infinity;
    for (const row of list.querySelectorAll<HTMLElement>("[data-sort-index]")) {
      const { top, bottom } = row.getBoundingClientRect();
      const distance = Math.max(top - y, y - bottom, 0);
      if (distance < nearest) {
        nearest = distance;
        target.current = row;
      }
    }
    target.current?.classList.add("dropHere");
  }
  function release() {
    if (held.current) clearInterval(held.current.timer);
    held.current = null;
    clear();
  }
  useEffect(() => release, []);
  return (
    <button
      type="button"
      className="grip"
      aria-label={"Drag " + name}
      title="Drag to reorder, or use the arrow buttons"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const handle = e.currentTarget;
        handle.setPointerCapture(e.pointerId);
        release();
        // Keep scrolling while the finger rests near the top or bottom edge.
        const timer = window.setInterval(() => {
          if (!held.current?.moving) return;
          const { y } = held.current;
          if (y >= ceiling && y <= floor() - 30) return;
          window.scrollBy(0, y < ceiling ? -8 : 8);
          aim(handle);
        }, 16);
        held.current = {
          x: e.clientX,
          y: e.clientY,
          timer,
          moving: false,
        };
      }}
      onPointerMove={(e) => {
        if (!held.current || !e.currentTarget.hasPointerCapture(e.pointerId))
          return;
        // A small tremble while tapping is not a drag.
        const { x, y } = held.current;
        held.current.moving ||= Math.hypot(e.clientX - x, e.clientY - y) > 6;
        if (!held.current.moving) return;
        held.current.x = e.clientX;
        held.current.y = e.clientY;
        aim(e.currentTarget);
      }}
      onPointerUp={(e) => {
        const own = e.currentTarget.closest<HTMLElement>("[data-sort-index]");
        const index = target.current?.dataset.sortIndex;
        release();
        if (index !== undefined && index !== own?.dataset.sortIndex)
          move(Number(index));
      }}
      onLostPointerCapture={release}
      onPointerCancel={release}
      onKeyDown={(e) => {
        if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        const row = e.currentTarget.closest<HTMLElement>("[data-sort-index]")!;
        const to =
          Number(row.dataset.sortIndex) + (e.key === "ArrowUp" ? -1 : 1);
        if (
          row
            .closest("[data-sort-list]")
            ?.querySelector('[data-sort-index="' + to + '"]')
        )
          move(to);
      }}
    >
      <GripVertical size={18} />
    </button>
  );
}
