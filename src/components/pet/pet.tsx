import { useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { REACTIONS } from "@/pet/habits";
import { findPerches, isFree, nearestSpot, pointOn } from "@/pet/perches";
import type { Point, Spot } from "@/pet/perches";
import { face, hold, moved, pet, setCenterSide, setTravel, settle, usePet, wantsToMove } from "@/stores/pet";
import { Parrot } from "./parrot";

/** Pixels the pointer moves before a click becomes a drag. */
const DRAG_START = 6;
const WALK_SPEED = 70;
/** Shorter ways, on the same perch, are walked. */
const MAX_WALK = 260;
/** How far the eyes notice the pointer, and how much they turn. */
const SIGHT = 360;
const GAZE = 13;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Moves the parrot around. The position is written straight to the element:
 * it changes every frame while dragging and nothing else depends on it.
 */
function createMotion(layer: HTMLElement, element: HTMLElement) {
  const root = layer.closest("[data-slot=sheet-content]") ?? document.getElementById("root")!;
  let point: Point = { x: 0, y: 0 };
  /** Where it stands or is heading to. */
  let target: Point | null = null;
  let flight: Animation | null = null;

  const width = () => element.offsetWidth;
  const height = () => element.offsetHeight;
  const transform = ({ x, y }: Point) =>
    `translate(${x - width() / 2}px, ${y - height() * 0.99}px)`;

  function place(to: Point) {
    point = to;
    element.style.transform = transform(to);
  }

  /** Stops wherever it is. */
  function halt() {
    if (!flight) return;
    const box = element.getBoundingClientRect();
    const area = layer.getBoundingClientRect();
    flight.onfinish = null;
    flight.cancel();
    flight = null;
    place({ x: box.left - area.left + box.width / 2, y: box.top - area.top + box.height * 0.99 });
  }

  const perches = () => findPerches(root, layer.getBoundingClientRect(), width(), height());

  function resolve(spot: Spot): Point {
    const all = perches();
    const perch = all.find((p) => p.id === spot.perch) ?? all[0];
    return pointOn(perch, spot.at, width());
  }

  /** Looks towards the content when it stops by the edge. */
  function lookInwards() {
    const share = point.x / layer.clientWidth;
    if (share > 0.75) face(-1);
    else if (share < 0.25) face(1);
  }

  function go(to: Point) {
    halt();
    target = to;
    const from = point;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (reducedMotion.matches || distance < 2) {
      place(to);
      lookInwards();
      return;
    }
    const walking = Math.abs(to.y - from.y) < 4 && distance <= MAX_WALK;
    const lift = Math.min(140, distance * 0.35);
    const middle = {
      x: (from.x + to.x) / 2,
      y: Math.max(Math.min(from.y, to.y) - lift, height()),
    };
    if (Math.abs(to.x - from.x) > 4) face(to.x > from.x ? 1 : -1);
    setTravel(walking ? "walk" : "fly");
    flight = element.animate(
      walking
        ? [{ transform: transform(from) }, { transform: transform(to) }]
        : [
            { transform: transform(from), easing: "ease-out" },
            { transform: transform(middle), easing: "ease-in" },
            { transform: transform(to) },
          ],
      walking
        ? (distance / WALK_SPEED) * 1000
        : Math.min(Math.max(distance * 1.8, 600), 1800),
    );
    flight.onfinish = () => {
      flight = null;
      place(to);
      setTravel(null);
      lookInwards();
    };
    // Where it ends up even if the animation is dropped.
    element.style.transform = transform(to);
  }

  /** Follows the perch when the layout changes. */
  function follow() {
    const to = resolve(usePet.getState().spot);
    if (!target || Math.hypot(to.x - target.x, to.y - target.y) > 1) go(to);
  }

  function stroll(kind: "flee" | "walk" | "anywhere") {
    moved();
    if (reducedMotion.matches) return;
    const area = layer.getBoundingClientRect();
    const all = perches();
    const { spot } = usePet.getState();
    const here = all.find((p) => p.id === spot.perch) ?? all[0];
    const others = all.filter((p) => p !== here);
    const options = kind === "walk" ? [here] : kind === "flee" && others.length ? others : all;
    for (let attempt = 0; attempt < 6; attempt++) {
      const perch = options[Math.floor(Math.random() * options.length)];
      let at = Math.random();
      if (kind === "walk") {
        const reach = MAX_WALK / Math.max(perch.right - perch.left - width(), 1);
        at = Math.min(Math.max(spot.at + (at * 2 - 1) * reach, 0), 1);
      }
      const to = pointOn(perch, at, width());
      if (Math.hypot(to.x - point.x, to.y - point.y) < 40) continue;
      if (!isFree(to, area, width(), height())) continue;
      settle({ perch: perch.id, at });
      go(to);
      return;
    }
  }

  setCenterSide(() => (point.x < layer.clientWidth / 2 ? 1 : -1));

  return {
    place,
    halt,
    follow,
    stroll,
    position: () => point,
    busy: () => flight !== null,
    /** Lands on the closest perch. */
    drop() {
      const spot = nearestSpot(perches(), point, width());
      settle(spot);
      go(resolve(spot));
    },
    /** Appears in place, or flies in from the splash screen the first time. */
    enter() {
      const to = resolve(usePet.getState().spot);
      if (usePet.getState().arrived || reducedMotion.matches) {
        target = to;
        place(to);
        lookInwards();
      } else {
        place({ x: layer.clientWidth / 2, y: layer.clientHeight / 2 + height() / 2 });
        go(to);
      }
      usePet.setState({ arrived: true });
    },
    dispose() {
      if (flight) {
        flight.onfinish = null;
        flight.cancel();
      }
      setTravel(null);
    },
  };
}

/** Turns the eyes to the mouse when it is around. */
function useGaze(element: { current: HTMLElement | null }) {
  useEffect(() => {
    let frame = 0;
    function onMove(event: globalThis.PointerEvent) {
      if (event.pointerType !== "mouse" || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const node = element.current;
        if (!node) return;
        const box = node.getBoundingClientRect();
        const { facing } = usePet.getState();
        const dx = event.clientX - (box.left + box.width * (facing === 1 ? 0.63 : 0.37));
        const dy = event.clientY - (box.top + box.height * 0.35);
        const distance = Math.hypot(dx, dy);
        const turn = distance > SIGHT ? 0 : GAZE / Math.max(distance, 30);
        node.style.setProperty("--pet-gaze-x", `${dx * turn * facing}px`);
        node.style.setProperty("--pet-gaze-y", `${dy * turn}px`);
      });
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [element]);
}

/**
 * The parrot that lives in the app. Purely decorative. What it does is decided
 * in src/pet/habits.ts and src/stores/pet.ts; this draws it and moves it.
 */
export function Pet() {
  const layer = useRef<HTMLDivElement>(null);
  const element = useRef<HTMLDivElement>(null);
  const motion = useRef<ReturnType<typeof createMotion>>(null);
  const press = useRef<{ x: number; y: number; from: Point; dragging: boolean } | null>(null);
  const look = usePet((s) => s.look);
  const sequence = usePet((s) => s.sequence);
  const facing = usePet((s) => s.facing);
  const reaction = usePet((s) => s.reaction);
  const held = usePet((s) => s.mood === "held");
  useGaze(element);

  useEffect(() => {
    const current = createMotion(layer.current!, element.current!);
    motion.current = current;
    current.enter();
    // Perches move for many reasons: window, panels, player, sheets sliding in.
    const timer = setInterval(() => {
      if (document.hidden || press.current?.dragging) return;
      const wish = current.busy() ? null : wantsToMove();
      if (wish) current.stroll(wish);
      else current.follow();
    }, 400);
    return () => {
      clearInterval(timer);
      current.dispose();
      if (press.current?.dragging) hold(false);
      press.current = null;
    };
  }, []);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || press.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {
      x: event.clientX,
      y: event.clientY,
      from: motion.current!.position(),
      dragging: false,
    };
  }

  function onPointerMove(event: PointerEvent) {
    const start = press.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.dragging) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      start.dragging = true;
      motion.current!.halt();
      start.from = motion.current!.position();
      setTravel(null);
      hold(true);
    }
    motion.current!.place({ x: start.from.x + dx, y: start.from.y + dy });
  }

  function onPointerEnd(event: PointerEvent) {
    const start = press.current;
    if (!start) return;
    press.current = null;
    if (start.dragging) {
      hold(false);
      motion.current!.drop();
    } else if (event.type === "pointerup") pet();
  }

  return (
    <div ref={layer} className="pet-layer" aria-hidden>
      <div
        ref={element}
        className="pet"
        data-held={held || undefined}
        style={{ "--pet-ms": `${reaction ? REACTIONS[reaction].ms : 1000}ms` } as CSSProperties}
        // Keeps the focus where it is, such as in the search field.
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="pet-flip" data-facing={facing}>
          <Parrot key={sequence} look={look} />
        </div>
      </div>
    </div>
  );
}
