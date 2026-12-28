/** Tells when the parrot, held by the user, is being shaken instead of carried. */

/** Each stroke goes at least this far, in pixels, before it turns back. */
const STROKE = 30;
/** A slower turn starts the count again. */
const PAUSE = 450;
const DIZZY_AT = 4;
const FURIOUS_AT = 9;

export type Shaken = "calm" | "dizzy" | "furious";

interface Axis {
  /** Furthest point of the current stroke. */
  peak: number;
  /** The other end, until it is known which way the first stroke goes. */
  start: number;
  direction: 1 | -1 | 0;
}

/** Follows the pointer of one hold. It never gets better before being let go. */
export function trackShaking(x: number, y: number) {
  const axes: Axis[] = [x, y].map((peak) => ({ peak, start: peak, direction: 0 }));
  let turns = 0;
  let lastTurn = 0;
  let state: Shaken = "calm";

  return (x: number, y: number, now: number): Shaken => {
    [x, y].forEach((value, i) => {
      const axis = axes[i];
      if (!axis.direction) {
        axis.start = Math.min(axis.start, value);
        axis.peak = Math.max(axis.peak, value);
        if (axis.peak - axis.start < STROKE) return;
        axis.direction = value === axis.peak ? 1 : -1;
        axis.peak = value;
        return;
      }
      const moved = value - axis.peak;
      if (moved * axis.direction > 0) axis.peak = value;
      else if (Math.abs(moved) >= STROKE) {
        turns = now - lastTurn <= PAUSE ? turns + 1 : 1;
        lastTurn = now;
        axis.direction = moved > 0 ? 1 : -1;
        axis.peak = value;
      }
    });
    if (turns >= FURIOUS_AT) state = "furious";
    else if (turns >= DIZZY_AT && state === "calm") state = "dizzy";
    return state;
  };
}
