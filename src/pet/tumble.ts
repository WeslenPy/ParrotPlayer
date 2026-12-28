/**
 * What the movement of the phone does to the parrot. Works on the readings of
 * the sensors, so it can be tested without a phone. Vectors use the axes of the
 * screen as in CSS: x to the right and y down, whichever way the phone is held.
 */

export interface Vector {
  x: number;
  y: number;
}

/**
 * Turns a reading of an accelerometer, in the axes of the device, into where
 * things on the screen are pushed. `angle` is that of `screen.orientation`.
 */
export function toScreen(x: number, y: number, angle: number): Vector {
  const turn = (angle * Math.PI) / 180;
  return {
    x: y * Math.sin(turn) - x * Math.cos(turn),
    y: x * Math.sin(turn) + y * Math.cos(turn),
  };
}

export interface Reading {
  /** Where down is, in m/s² along the screen. Close to zero lying flat. */
  pull: Vector;
  /** What comes from moving the phone, without the gravity. */
  push: Vector;
}

/** Time constants, in ms: with a gyroscope the gravity comes almost clean. */
const CLEAN_LAG = 80;
const ROUGH_LAG = 400;

/** Tells the gravity from the movement. `linear` is null on phones that can not. */
export function trackGravity() {
  let pull: Vector | null = null;
  return (total: Vector, linear: Vector | null, ms: number): Reading => {
    const down = linear ? { x: total.x - linear.x, y: total.y - linear.y } : total;
    const share = pull ? 1 - Math.exp(-ms / (linear ? CLEAN_LAG : ROUGH_LAG)) : 1;
    const from = pull ?? down;
    pull = { x: from.x + (down.x - from.x) * share, y: from.y + (down.y - from.y) * share };
    return { pull, push: linear ?? { x: total.x - pull.x, y: total.y - pull.y } };
  };
}

/** Below this the phone is lying on something and has no up or down. */
const FLAT = 2;
const MAX_LEAN = 30;

/** How far the phone is turned from upright, in degrees; null while it lies flat. */
export function rollOf({ x, y }: Vector): number | null {
  return Math.hypot(x, y) <= FLAT ? null : (Math.atan2(x, y) * 180) / Math.PI;
}

/** Degrees that the parrot turns on its feet to stay upright. */
export function leanOf(pull: Vector): number {
  const roll = rollOf(pull);
  if (roll === null) return 0;
  const grip = Math.min(1, (Math.hypot(pull.x, pull.y) - FLAT) / 3);
  return -Math.min(MAX_LEAN, Math.max(-MAX_LEAN, roll)) * grip;
}

export interface Body extends Vector {
  vx: number;
  vy: number;
}

export interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Pixels per second squared for each m/s². Far from real, to fill a phone. */
const PUSH = 700;
const PULL = 220;
const MAX_SPEED = 2600;
/** Speed left after hitting a side. */
const BOUNCE = 0.6;

export interface Impact {
  body: Body;
  /** Speed at which it hit each pair of sides; zero if it did not. */
  hitX: number;
  hitY: number;
}

/** Moves it for a moment, bouncing on the sides of the screen. */
export function tumble(body: Body, { pull, push }: Reading, bounds: Bounds, ms: number): Impact {
  const time = ms / 1000;
  const capped = (speed: number) => Math.min(MAX_SPEED, Math.max(-MAX_SPEED, speed));
  let vx = capped(body.vx + (push.x * PUSH + pull.x * PULL) * time);
  let vy = capped(body.vy + (push.y * PUSH + pull.y * PULL) * time);
  const freeX = body.x + vx * time;
  const freeY = body.y + vy * time;
  const x = Math.min(bounds.right, Math.max(bounds.left, freeX));
  const y = Math.min(bounds.bottom, Math.max(bounds.top, freeY));
  const hitX = x === freeX ? 0 : Math.abs(vx);
  const hitY = y === freeY ? 0 : Math.abs(vy);
  if (hitX) vx *= -BOUNCE;
  if (hitY) vy *= -BOUNCE;
  return { body: { x, y, vx, vy }, hitX, hitY };
}
