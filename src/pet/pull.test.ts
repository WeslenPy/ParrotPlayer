import { describe, expect, it } from "vitest";
import { pull } from "./pull";

const tip = { x: 70, y: 610 };
const from = (x: number, y: number) => ({ x: tip.x + x, y: tip.y + y });

describe("pull", () => {
  it("does nothing to a tail that is only touched", () => {
    const { transform, plucked } = pull(tip, tip);
    expect(transform).toContain("scaleX(1.000)");
    expect(plucked).toBe(false);
  });

  it("only takes a feather when pulled hard and outwards", () => {
    expect(pull(tip, from(-20, 20)).plucked).toBe(false);
    expect(pull(tip, from(-80, 80)).plucked).toBe(true);
    // Across the body, to the other side.
    expect(pull(tip, from(500, -400)).plucked).toBe(false);
  });

  it("stretches and turns up to a limit", () => {
    expect(pull(tip, from(-900, 900)).transform).toContain("scaleX(1.900)");
    expect(pull(tip, { x: 160, y: 500 }).transform).toContain("scaleX(0.850)");
    const turn = (to: { x: number; y: number }) => {
      const [first, last] = [...pull(tip, to).transform.matchAll(/rotate\((.+?)deg\)/g)].map((m) => Number(m[1]));
      return first + last;
    };
    expect(turn({ x: 60, y: 300 })).toBeCloseTo(50, 0);
    expect(turn({ x: 400, y: 640 })).toBeCloseTo(-50, 0);
  });
});
