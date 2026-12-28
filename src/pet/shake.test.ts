import { expect, it } from "vitest";
import { trackShaking } from "./shake";

/** Goes from side to side, `every` ms each way. */
function shake(strokes: number, reach: number, every: number, vertical = false) {
  const track = trackShaking(0, 0);
  const states = [];
  for (let i = 1; i <= strokes; i++) {
    const at = i % 2 ? reach : 0;
    states.push(vertical ? track(0, at, i * every) : track(at, 0, i * every));
  }
  return states;
}

it("gets dizzy and then furious, in any direction", () => {
  for (const vertical of [false, true]) {
    const states = shake(12, 80, 120, vertical);
    expect(states[2]).toBe("calm");
    expect(states[5]).toBe("dizzy");
    expect(states.at(-1)).toBe("furious");
  }
});

it("does not mind being carried, trembling hands or slow swings", () => {
  const track = trackShaking(0, 0);
  for (let i = 0; i < 50; i++) expect(track(i * 20, i * 8, i * 16)).toBe("calm");
  expect(shake(40, 12, 60).at(-1)).toBe("calm");
  expect(shake(40, 80, 700).at(-1)).toBe("calm");
});

it("stays dizzy after a pause, until it is let go", () => {
  const track = trackShaking(0, 0);
  for (let i = 1; i <= 6; i++) track(i % 2 ? 80 : 0, 0, i * 100);
  expect(track(0, 0, 9000)).toBe("dizzy");
});

it("notices swings around the point where it began", () => {
  const track = trackShaking(0, 0);
  let state = "calm";
  for (let ms = 0; ms < 2000; ms += 16) state = track(22 * Math.sin(ms / 45), 0, ms);
  expect(state).toBe("furious");
});
