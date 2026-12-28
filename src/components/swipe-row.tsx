import { useEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import { Trash2 } from "lucide-react";

/** Width of the button that the row uncovers. */
const ACTION = 76;
/** Pixels before it is clear that the row is being dragged, and to which side. */
const START = 8;
/** Dragged over this share of its width, it goes without another tap. */
const FULL = 0.6;
const SETTLE_MS = 180;

/** Only one row stays open at a time. */
let openRow: (() => void) | null = null;

/** Closes the open row, as when the list scrolls. */
export const closeSwipe = () => openRow?.();

/**
 * Slides to the left and uncovers a button that removes it. The same action must
 * exist elsewhere, such as in the menu of the row, for those who can not drag.
 */
export function SwipeRow({ label, onRemove, children }: { label: string; onRemove: () => void; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const action = useRef<HTMLDivElement>(null);
  const offset = useRef(0);
  const drag = useRef<{ x: number; y: number; from: number; active: boolean } | null>(null);
  /** The click at the end of a drag does not count. */
  const dragged = useRef(false);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Written straight to the elements: it changes with every move of the finger.
  function slide(to: number, animated: boolean) {
    offset.current = to;
    const transition = (property: string) => (animated ? `${property} ${SETTLE_MS}ms ease-out` : "none");
    content.current!.style.transition = transition("transform");
    content.current!.style.transform = to ? `translateX(${-to}px)` : "";
    action.current!.style.transition = transition("width");
    action.current!.style.width = `${to}px`;
  }

  const close = useRef(() => {
    if (openRow === close.current) openRow = null;
    if (content.current) slide(0, true);
  });

  function remove() {
    if (leaving.current) return;
    if (openRow === close.current) openRow = null;
    slide(row.current!.offsetWidth, true);
    leaving.current = setTimeout(onRemove, SETTLE_MS);
  }

  useEffect(
    () => () => {
      if (openRow === close.current) openRow = null;
    },
    [],
  );

  function onPointerDown(event: PointerEvent) {
    dragged.current = false;
    if (event.button !== 0 || !event.isPrimary || leaving.current) return;
    if (openRow && openRow !== close.current) closeSwipe();
    drag.current = { x: event.clientX, y: event.clientY, from: offset.current, active: false };
  }

  function onPointerMove(event: PointerEvent) {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (!start.active) {
      const dy = Math.abs(event.clientY - start.y);
      if (Math.max(Math.abs(dx), dy) < START) return;
      if (dy > Math.abs(dx) || (dx > 0 && !start.from)) {
        drag.current = null;
        return;
      }
      start.active = dragged.current = true;
      row.current!.setPointerCapture(event.pointerId);
    }
    slide(Math.min(Math.max(start.from - dx, 0), row.current!.offsetWidth), false);
  }

  function onPointerEnd(event: PointerEvent) {
    const start = drag.current;
    drag.current = null;
    if (!start?.active) return;
    if (event.type === "pointerup" && offset.current > row.current!.offsetWidth * FULL) return remove();
    // It opens or closes in the direction it was going.
    const opens = event.type === "pointerup" && offset.current > (start.from ? ACTION * 0.75 : ACTION * 0.4);
    if (!opens) return close.current();
    slide(ACTION, true);
    openRow = close.current;
  }

  return (
    <div
      ref={row}
      className="relative touch-pan-y overflow-hidden rounded-md"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        const inside = action.current!.contains(event.target as Node);
        if (!dragged.current && (inside || !offset.current)) return;
        event.stopPropagation();
        event.preventDefault();
        if (!dragged.current) close.current();
        dragged.current = false;
      }}
    >
      <div ref={content}>{children}</div>
      <div ref={action} className="absolute inset-y-0 right-0 w-0 overflow-hidden">
        <button
          type="button"
          // Out of reach while covered; the menu of the row has the same option.
          tabIndex={-1}
          title={label}
          aria-label={label}
          onClick={remove}
          className="grid size-full place-items-center bg-red-600 text-white outline-none"
        >
          <Trash2 className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
