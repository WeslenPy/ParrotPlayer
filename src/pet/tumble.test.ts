import { describe, expect, it } from "vitest";
import { leanOf, rollOf, toScreen, trackGravity, tumble } from "./tumble";
import type { Body } from "./tumble";

const G = 9.8;
const still = { x: 0, y: 0 };
const near = (x: number, y: number) => ({ x: expect.closeTo(x, 5), y: expect.closeTo(y, 5) });

describe("toScreen", () => {
  it("finds the floor in every orientation of the screen", () => {
    expect(toScreen(0, G, 0)).toEqual(near(0, G));
    // On its left side, on its right side and upside down, with the screen turned along.
    expect(toScreen(G, 0, 90)).toEqual(near(0, G));
    expect(toScreen(-G, 0, 270)).toEqual(near(0, G));
    expect(toScreen(0, -G, 180)).toEqual(near(0, G));
  });

  it("falls to the side that is down when the screen does not turn", () => {
    // Turned clockwise, the right side of the phone points to the floor.
    expect(toScreen(-G, 0, 0)).toEqual(near(G, 0));
    expect(toScreen(G, 0, 0)).toEqual(near(-G, 0));
  });
});

describe("leanOf", () => {
  const tilted = (degrees: number) => {
    const turn = (degrees * Math.PI) / 180;
    return { x: G * Math.sin(turn), y: G * Math.cos(turn) };
  };

  it("turns against the phone, only so far", () => {
    expect(leanOf(tilted(0))).toBeCloseTo(0);
    expect(leanOf(tilted(20))).toBeCloseTo(-20);
    expect(leanOf(tilted(-20))).toBeCloseTo(20);
    expect(leanOf(tilted(80))).toBe(-30);
  });

  it("does not care when the phone lies flat", () => {
    expect(leanOf({ x: 1, y: 0.5 })).toBe(0);
    expect(rollOf({ x: 1, y: 0.5 })).toBeNull();
  });
});

describe("trackGravity", () => {
  it("tells a shake from the gravity, with or without a gyroscope", () => {
    for (const gyroscope of [true, false]) {
      const track = trackGravity();
      let reading = track({ x: 0, y: G }, still, 16);
      let strongest = 0;
      for (let i = 0; i < 120; i++) {
        const push = { x: 20 * Math.sin(i * 0.4), y: 0 };
        reading = track({ x: push.x, y: G }, gyroscope ? push : null, 16);
        strongest = Math.max(strongest, Math.abs(reading.push.x));
        expect(Math.abs(reading.pull.x)).toBeLessThan(4);
      }
      expect(strongest).toBeGreaterThan(15);
      expect(reading.pull.y).toBeCloseTo(G);
    }
  });
});

describe("tumble", () => {
  const bounds = { left: 0, right: 300, top: 80, bottom: 700 };

  it("goes from side to side when shaken and never leaves the screen", () => {
    let body: Body = { x: 150, y: 700, vx: 0, vy: 0 };
    const sides = new Set<number>();
    for (let i = 0; i < 180; i++) {
      const push = { x: 20 * Math.sin((i * 16 * 2 * Math.PI) / 280), y: 0 };
      const next = tumble(body, { push, pull: { x: 0, y: G } }, bounds, 16);
      body = next.body;
      if (next.hitX > 400) sides.add(body.x);
      expect(body.x).toBeGreaterThanOrEqual(0);
      expect(body.x).toBeLessThanOrEqual(300);
      expect(body.y).toBeLessThanOrEqual(700);
    }
    expect([...sides].sort((a, b) => a - b)).toEqual([0, 300]);
  });

  it("ends up on the floor when left alone", () => {
    let body: Body = { x: 150, y: 200, vx: 0, vy: 0 };
    for (let i = 0; i < 400; i++) body = tumble(body, { push: still, pull: { x: 0, y: G } }, bounds, 16).body;
    expect(body.y).toBeGreaterThan(690);
  });
});
