import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import { move } from "@/lib/order";
import { cn } from "@/lib/utils";

/** Pixels that tell a drag from a click. */
const START = 6;
/** A finger has to rest first, since moving it scrolls the list. */
const HOLD_MS = 350;
/** Near the edges the list scrolls, up to this many pixels per frame. */
const EDGE = 48;
const SCROLL_STEP = 10;

interface Gesture {
  id: string;
  from: number;
  pointer: number;
  x: number;
  startY: number;
  y: number;
  touch: boolean;
  active: boolean;
  timer?: ReturnType<typeof setTimeout>;
  frame: number;
  /** Measured when it starts, before anything moves. */
  boxes: { top: number; height: number }[];
  scroller: Element | null;
  scroll: number;
}

interface Drag {
  id: string;
  from: number;
  to: number;
  offset: number;
  height: number;
}

/**
 * Rows that change places when dragged: at once with the mouse, after a long
 * press on touch screens. Alt with the arrows does the same on the keyboard.
 */
export function SortableList(props: {
  ids: string[];
  render: (id: string) => ReactNode;
  onReorder: (ids: string[]) => void;
}) {
  const { ids, onReorder } = props;
  const list = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  /** The click at the end of a drag does not count. */
  const dragged = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const latest = useRef<Drag | null>(null);

  function show(next: Drag | null) {
    latest.current = next;
    setDrag(next);
  }

  function stop() {
    const now = gesture.current;
    if (!now) return;
    clearTimeout(now.timer);
    cancelAnimationFrame(now.frame);
    gesture.current = null;
    show(null);
  }

  useEffect(() => {
    const element = list.current!;
    // Only a listener that is not passive can keep the finger from scrolling.
    const hold = (event: TouchEvent) => gesture.current?.active && event.preventDefault();
    element.addEventListener("touchmove", hold, { passive: false });
    return () => {
      element.removeEventListener("touchmove", hold);
      clearTimeout(gesture.current?.timer);
      cancelAnimationFrame(gesture.current?.frame ?? 0);
      gesture.current = null;
    };
  }, []);

  function follow(now: Gesture) {
    const { boxes, from } = now;
    const box = boxes[from];
    const last = boxes[boxes.length - 1];
    const wanted = now.y - now.startY + (now.scroller?.scrollTop ?? 0) - now.scroll;
    const lowest = last.top + last.height - box.height - box.top;
    const offset = Math.min(Math.max(wanted, boxes[0].top - box.top), lowest);
    const middle = box.top + box.height / 2 + offset;
    let to = from;
    while (to < boxes.length - 1 && middle > boxes[to + 1].top) to++;
    while (to > 0 && middle < boxes[to - 1].top + boxes[to - 1].height) to--;
    show({ id: now.id, from, to, offset, height: box.height });
  }

  function begin(now: Gesture) {
    clearTimeout(now.timer);
    now.active = dragged.current = true;
    now.boxes = Array.from(list.current!.children, (row) => {
      const { offsetTop: top, offsetHeight: height } = row as HTMLElement;
      return { top, height };
    });
    now.scroller = list.current!.closest(".overflow-y-auto");
    now.scroll = now.scroller?.scrollTop ?? 0;
    list.current!.setPointerCapture(now.pointer);
    follow(now);
    const tick = () => {
      const area = now.scroller?.getBoundingClientRect();
      if (area) {
        const above = area.top + EDGE - now.y;
        const below = now.y - (area.bottom - EDGE);
        const push = above > 0 ? -above : Math.max(below, 0);
        const before = now.scroller!.scrollTop;
        now.scroller!.scrollTop += Math.max(-1, Math.min(1, push / EDGE)) * SCROLL_STEP;
        if (now.scroller!.scrollTop !== before) follow(now);
      }
      now.frame = requestAnimationFrame(tick);
    };
    now.frame = requestAnimationFrame(tick);
  }

  function onPointerDown(event: PointerEvent) {
    dragged.current = false;
    if (event.button !== 0 || !event.isPrimary || ids.length < 2) return;
    const row = (event.target as Element).closest<HTMLElement>("[data-sortable]");
    const id = row?.dataset.sortable;
    if (!id) return;
    const now: Gesture = {
      id,
      from: ids.indexOf(id),
      pointer: event.pointerId,
      x: event.clientX,
      startY: event.clientY,
      y: event.clientY,
      touch: event.pointerType === "touch",
      active: false,
      frame: 0,
      boxes: [],
      scroller: null,
      scroll: 0,
    };
    if (now.touch) now.timer = setTimeout(() => begin(now), HOLD_MS);
    gesture.current = now;
  }

  function onPointerMove(event: PointerEvent) {
    const now = gesture.current;
    if (!now || event.pointerId !== now.pointer) return;
    now.y = event.clientY;
    if (now.active) return follow(now);
    if (Math.hypot(event.clientX - now.x, now.y - now.startY) < START) return;
    if (now.touch) stop();
    else begin(now);
  }

  function onPointerUp() {
    const end = latest.current;
    stop();
    if (end && end.to !== end.from) onReorder(move(ids, end.from, end.to));
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && gesture.current?.active) return stop();
    const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
    if (!event.altKey || !step) return;
    const row = (event.target as Element).closest<HTMLElement>("[data-sortable]");
    const from = ids.indexOf(row?.dataset.sortable ?? "");
    const to = from + step;
    if (from < 0 || to < 0 || to >= ids.length) return;
    event.preventDefault();
    onReorder(move(ids, from, to));
  }

  function shiftOf(index: number) {
    if (!drag) return 0;
    if (index === drag.from) return drag.offset;
    if (index > drag.from && index <= drag.to) return -drag.height;
    if (index < drag.from && index >= drag.to) return drag.height;
    return 0;
  }

  return (
    <div
      ref={list}
      className={cn("relative", drag && "cursor-grabbing **:cursor-grabbing")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={stop}
      onKeyDown={onKeyDown}
      onDragStart={(event) => event.preventDefault()}
      onClickCapture={(event) => {
        if (!dragged.current) return;
        dragged.current = false;
        event.stopPropagation();
        event.preventDefault();
      }}
    >
      {ids.map((id, index) => {
        const lifted = drag?.id === id;
        const shift = shiftOf(index);
        return (
          <div
            key={id}
            data-sortable={id}
            className={cn(
              "rounded-md",
              // Only while dragging: at the end each is already in its new place.
              drag && !lifted && "transition-[translate] duration-150",
              lifted && "relative z-10 bg-accent shadow-lg shadow-black/30",
            )}
            style={shift ? { translate: `0 ${shift}px` } : undefined}
          >
            {props.render(id)}
          </div>
        );
      })}
    </div>
  );
}
