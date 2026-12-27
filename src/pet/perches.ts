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

/** Perches inside `root`, in coordinates of `layer`, with room for the parrot. */
export function findPerches(root: Element, layer: DOMRect, width: number, height: number): Perch[] {
  const perches = [...root.querySelectorAll<HTMLElement>("[data-perch]")].flatMap((element) => {
    const box = element.getBoundingClientRect();
    const y = box.top - layer.top;
    if (box.width < width || y < height || y > layer.height) return [];
    return [{ id: element.dataset.perch!, left: box.left - layer.left, right: box.right - layer.left, y }];
  });
  // Something to stand on even where the layout has no perch.
  return perches.length ? perches : [{ id: "floor", left: 0, right: layer.width, y: layer.height }];
}

export const pointOn = (perch: Perch, at: number, width: number): Point => ({
  x: perch.left + width / 2 + at * (perch.right - perch.left - width),
  y: perch.y,
});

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
