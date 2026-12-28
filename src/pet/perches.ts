/** Where the parrot can stand: the top edges of elements with `data-perch`. */

export interface Perch {
  id: string;
  left: number;
  right: number;
  /** Where the feet go. */
  y: number;
}

/** A place on a perch; `at` goes from 0, its left end, to 1. */
export interface Spot {
  perch: string;
  at: number;
}

export interface Point {
  /** Middle of the feet. */
  x: number;
  y: number;
}

/** Whether scrolling took the top edge of an element out of sight. */
function isScrolledAway(element: Element, root: Element, top: number): boolean {
  for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowY === "visible") continue;
    const box = parent.getBoundingClientRect();
    if (top < box.top - 1 || top > box.bottom + 1) return true;
  }
  return false;
}

/** Perches inside `root`, in coordinates of `layer`, with room for the parrot. */
export function findPerches(root: Element, layer: DOMRect, width: number, height: number): Perch[] {
  const perches = [...root.querySelectorAll<HTMLElement>("[data-perch]")].flatMap((element) => {
    const box = element.getBoundingClientRect();
    const y = box.top - layer.top;
    if (box.width < width || y < height || y > layer.height) return [];
    if (isScrolledAway(element, root, box.top)) return [];
    return [{ id: element.dataset.perch!, left: box.left - layer.left, right: box.right - layer.left, y }];
  });
  // Something to stand on even where the layout has no perch.
  return perches.length ? perches : [{ id: "floor", left: 0, right: layer.width, y: layer.height }];
}

export const pointOn = (perch: Perch, at: number, width: number): Point => ({
  x: perch.left + width / 2 + at * (perch.right - perch.left - width),
  y: perch.y,
});

/** From the middle of the feet to the tip of the beak when it pecks, in widths of the parrot. */
const PECK_REACH = 0.58;
/** How far below the top of a button the feet go, so that the beak touches it. */
const PECK_DEPTH = 5;

/** Where it can stand to peck a button, on the left and on the right of it. */
export function peckPoints(button: DOMRect, layer: DOMRect, width: number, height: number): Point[] {
  const middle = button.left + button.width / 2 - layer.left;
  const y = button.top - layer.top + PECK_DEPTH;
  if (!button.width || y < height || y > layer.height) return [];
  return [-1, 1]
    .map((side) => ({ x: middle + side * PECK_REACH * width, y }))
    .filter(({ x }) => x >= width / 2 && x <= layer.width - width / 2);
}

/** Points of a flight that are evenly spaced in time. */
const FLIGHT_STEPS = 32;

/**
 * A flight from one place to another: takes off gently, comes in from above the
 * perch and slows down until it touches it. Never goes higher than `ceiling`.
 */
export function flightPath(from: Point, to: Point, ceiling: number): Point[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lift = Math.min(140, Math.hypot(dx, dy) * 0.35);
  const top = (y: number) => Math.max(y, Math.min(ceiling, from.y, to.y));
  // Control points of a Bézier curve.
  const leave = { x: from.x + dx * 0.25, y: top(from.y - lift) };
  const approach = { x: to.x - dx * 0.12, y: top(to.y - Math.max(lift * 0.7, Math.abs(dy) * 0.3)) };
  return Array.from({ length: FLIGHT_STEPS + 1 }, (_, i) => {
    // The warp makes the landing slower than the takeoff.
    const time = 1 - (1 - i / FLIGHT_STEPS) ** 1.35;
    const t = time * time * (3 - 2 * time);
    const u = 1 - t;
    const mix = (a: number, b: number, c: number, d: number) =>
      u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    return {
      x: mix(from.x, leave.x, approach.x, to.x),
      y: mix(from.y, leave.y, approach.y, to.y),
    };
  });
}

/** The spot closest to a point. */
export function nearestSpot(perches: Perch[], point: Point, width: number): Spot {
  const options = perches.map((perch) => {
    const room = perch.right - perch.left - width;
    const at = room > 0 ? (point.x - perch.left - width / 2) / room : 0.5;
    const spot = { perch: perch.id, at: Math.min(Math.max(at, 0), 1) };
    const { x, y } = pointOn(perch, spot.at, width);
    return { spot, distance: Math.hypot(x - point.x, y - point.y) };
  });
  return options.reduce((a, b) => (b.distance < a.distance ? b : a)).spot;
}

const CONTROLS = "button, a, input, [role=slider], [data-slot=slider]";

/** Whether the parrot would stand there without covering a control. */
export function isFree({ x, y }: Point, layer: DOMRect, width: number, height: number): boolean {
  for (const dx of [-0.35, 0, 0.35]) {
    for (const dy of [0.1, 0.4, 0.7, 0.95]) {
      const under = document
        .elementsFromPoint(layer.left + x + dx * width, layer.top + y - dy * height)
        .find((element) => !element.closest(".pet-layer"));
      if (under?.closest(CONTROLS)) return false;
    }
  }
  return true;
}
