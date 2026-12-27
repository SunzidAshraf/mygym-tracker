import { GripVertical } from "lucide-react";
import { useRef } from "react";
// Keep ordinary vertical scrolling everywhere except on the handle.
// Each list supplies data-sort-index on its rows and arrow buttons as a fallback.
export function Grip({
  name,
  move,
}: {
  name: string;
  move: (index: number) => void;
}) {
  const target = useRef<HTMLElement | null>(null);
  function clear() {
    target.current?.classList.remove("dropHere");
    target.current = null;
  }
  return (
    <button
      type="button"
      className="grip"
      aria-label={"Drag " + name}
      title="Drag to reorder, or use the arrow buttons"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        clear();
        const list = e.currentTarget.closest("[data-sort-list]");
        const hit = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLElement>("[data-sort-index]");
        if (hit && hit.closest("[data-sort-list]") === list) {
          target.current = hit;
          hit.classList.add("dropHere");
        }
        if (e.clientY < 82 || e.clientY > window.innerHeight - 130)
          window.scrollBy(0, e.clientY < 82 ? -16 : 16);
      }}
      onPointerUp={() => {
        const index = target.current?.dataset.sortIndex;
        clear();
        if (index !== undefined) move(Number(index));
      }}
      onLostPointerCapture={clear}
      onPointerCancel={clear}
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
