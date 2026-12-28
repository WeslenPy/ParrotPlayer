/** Pulling the tail, in units of the drawing (src/components/pet/parrot.tsx). */

export interface Position {
  x: number;
  y: number;
}

/** Where the tail grows from; the same as the origin of .pet-pull. */
const ROOT: Position = { x: 160, y: 500 };
/** How much further than where it was grabbed before a feather comes off. */
const GIVES_AT = 90;
const MAX_STRETCH = 1.9;
/** Degrees that it turns to follow the hand. */
const MAX_TURN = 50;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const degrees = ({ x, y }: Position) => (Math.atan2(y - ROOT.y, x - ROOT.x) * 180) / Math.PI;
const reach = ({ x, y }: Position) => Math.hypot(x - ROOT.x, y - ROOT.y);

/** How the tail looks with the hand at `to`, and whether that was too much for it. */
export function pull(from: Position, to: Position): { transform: string; plucked: boolean } {
  const angle = degrees(from);
  // The short way around.
  const turn = ((((degrees(to) - angle) % 360) + 540) % 360) - 180;
  const stretch = clamp(reach(to) / Math.max(reach(from), 1), 0.85, MAX_STRETCH);
  // Stretched only along the direction in which it is pulled.
  const transform = `rotate(${(angle + clamp(turn, -MAX_TURN, MAX_TURN)).toFixed(1)}deg) scaleX(${stretch.toFixed(3)}) rotate(${(-angle).toFixed(1)}deg)`;
  return { transform, plucked: Math.abs(turn) < 90 && reach(to) - reach(from) >= GIVES_AT };
}
