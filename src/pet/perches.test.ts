import { describe, expect, it } from "vitest";
import { flightPath, peckPoints } from "./perches";

describe("flightPath", () => {
  const cases = {
    down: [{ x: 600, y: 200 }, { x: 900, y: 700 }],
    straightDown: [{ x: 300, y: 150 }, { x: 300, y: 700 }],
    up: [{ x: 900, y: 700 }, { x: 150, y: 176 }],
    level: [{ x: 100, y: 700 }, { x: 900, y: 700 }],
  } as const;

  it.each(Object.entries(cases))("lands softly: %s", (_, [from, to]) => {
    const path = flightPath(from, to, 110);
    expect(path[0]).toEqual(from);
    expect(path.at(-1)!.x).toBeCloseTo(to.x);
    expect(path.at(-1)!.y).toBeCloseTo(to.y);
    const speeds = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
    const fastest = Math.max(...speeds);
    expect(speeds.at(-1)!).toBeLessThan(fastest * 0.1);
    // It only slows down in the last quarter.
    const landing = speeds.slice(-8);
    landing.slice(1).forEach((speed, i) => expect(speed).toBeLessThanOrEqual(landing[i]));
    // It comes from above, never from below the perch.
    expect(path.at(-2)!.y).toBeLessThanOrEqual(to.y);
    expect(Math.min(...path.map((p) => p.y))).toBeGreaterThanOrEqual(110);
  });
});

describe("peckPoints", () => {
  const box = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height }) as DOMRect;
  const layer = box(0, 0, 400, 800);

  it("offers both sides of the button, at the same distance", () => {
    const [left, right] = peckPoints(box(180, 700, 40, 40), layer, 64, 80);
    expect(200 - left.x).toBeCloseTo(right.x - 200);
    expect(left.x).toBeLessThan(200);
    expect(left.y).toBe(right.y);
  });

  it("stays on the screen", () => {
    const places = peckPoints(box(350, 700, 44, 44), layer, 64, 80);
    expect(places).toHaveLength(1);
    expect(places[0].x).toBeLessThan(372);
  });

  it("gives up on a button that is hidden or has no room above", () => {
    expect(peckPoints(box(0, 0, 0, 0), layer, 64, 80)).toEqual([]);
    expect(peckPoints(box(180, 20, 40, 40), layer, 64, 80)).toEqual([]);
  });
});
