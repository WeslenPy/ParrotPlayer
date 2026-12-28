import { useEffect, useRef } from "react";
import { trackShaking } from "@/pet/shake";
import type { Shaken } from "@/pet/shake";
import { leanOf, rollOf, toScreen, trackGravity, tumble } from "@/pet/tumble";
import type { Body, Bounds, Reading, Vector } from "@/pet/tumble";
import { hold, react, rock, shake, usePet } from "@/stores/pet";
import { usePreferences } from "@/stores/preferences";

/** Phones and tablets; in tests also a browser that says it is one. */
export const hasMotion = /android/i.test(navigator.userAgent) && "DeviceMotionEvent" in window;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/** Pixels that `trackShaking` sees for each m/s²: steps and bumps are not enough. */
const SHAKE_SCALE = 30 / 24;
/** Still being shaken above this, in m/s², and over after this long without it. */
const SHAKING = 7;
const SHAKE_END = 700;
/** Hits that count, how far apart, and how many it takes. */
const HARD_HIT = 500;
const HIT_EVERY = 110;
const DIZZY_AT = 3;
const FURIOUS_AT = 8;
/** A turn this large, in degrees, against where the phone was a moment ago. */
const SWING = 25;
const SWING_MEMORY = 500;
const SWING_EVERY = 2500;
/** On a slope steeper than this for a while, it slides; it holds on again below the other. */
const STEEP = 40;
const GENTLE = 25;
const SLIDES_AFTER = 500;
const LEAN_LAG = 110;
/** Degrees that it rolls for each pixel. */
const SPIN = 0.55;

export interface Tumbler {
  /** Lets go of where it stands. Returns where it is, or null if it can not now. */
  begin(): Vector | null;
  bounds(): Bounds;
  move(to: Vector): void;
  /** No longer shaken: finds its feet again. */
  end(): void;
  /** The phone is on its side: 1 is the right one. */
  slide?(side: 1 | -1): void;
  /** The screen turned, and everything on it changed places. */
  turned(): void;
}

/** Makes the parrot feel how the phone is held, turned and shaken. */
export function usePhoneMotion(element: { current: HTMLElement | null }, create: () => Tumbler) {
  const enabled = usePreferences((s) => s.petMotion);
  const latest = useRef(create);
  latest.current = create;

  useEffect(() => {
    if (!hasMotion || !enabled) return;
    const node = element.current!;
    const flip = node.querySelector<HTMLElement>(".pet-flip")!;
    const tumbler = latest.current();
    let gravity = trackGravity();
    let track = trackShaking(0, 0);
    let reading: Reading | null = null;
    let body: Body | null = null;
    let lastEvent = 0;
    let lastPush = 0;
    let hits = 0;
    let lastHit = 0;
    /** Roll of a moment ago, in degrees. */
    let before: number | null = null;
    let lastSwing = 0;
    let steepSince = 0;
    let slid = false;
    let goal = 0;
    let angle = 0;
    let frame = 0;
    let lastFrame = 0;

    const run = () => {
      if (frame) return;
      lastFrame = performance.now();
      frame = requestAnimationFrame(step);
    };

    function begin(now: number) {
      const at = tumbler.begin();
      if (!at) return;
      body = { ...at, vx: 0, vy: 0 };
      hits = 0;
      lastPush = now;
      hold(true);
      node.dataset.tumbling = "";
      run();
    }

    function end() {
      body = null;
      delete node.dataset.tumbling;
      track = trackShaking(0, 0);
      // The shortest way back up.
      angle = ((((angle + 180) % 360) + 360) % 360) - 180;
      hold(false);
      tumbler.end();
    }

    function bump(speed: number, sideways: boolean, now: number) {
      if (speed < HARD_HIT || now - lastHit < HIT_EVERY) return;
      lastHit = now;
      hits++;
      const state: Shaken = hits >= FURIOUS_AT ? "furious" : hits >= DIZZY_AT ? "dizzy" : "calm";
      shake(state);
      flip.animate([{ scale: sideways ? "0.72 1.14" : "1.14 0.72" }, { scale: "1 1" }], { duration: 170, easing: "ease-out" });
    }

    function step(now: number) {
      const elapsed = Math.min(Math.max(now - lastFrame, 1), 40);
      lastFrame = now;
      if (body && reading) {
        if (now - lastPush > SHAKE_END) end();
        else if (!reducedMotion.matches) {
          const from = body.x;
          const impact = tumble(body, reading, tumbler.bounds(), elapsed);
          body = impact.body;
          angle += (body.x - from) * SPIN;
          tumbler.move(body);
          bump(impact.hitX, true, now);
          bump(impact.hitY, false, now);
        }
      }
      if (!body) angle += (goal - angle) * (1 - Math.exp(-elapsed / LEAN_LAG));
      const resting = !body && Math.abs(goal - angle) < 0.1;
      if (resting) angle = goal;
      node.style.setProperty("--pet-lean", `${angle.toFixed(1)}deg`);
      frame = resting ? 0 : requestAnimationFrame(step);
    }

    /** Held differently than a moment ago, or on its side. */
    function sway(pull: Vector, now: number, elapsed: number) {
      const roll = rollOf(pull);
      if (roll === null) {
        before = null;
        steepSince = 0;
        return;
      }
      if (before === null) before = roll;
      // The short way around, when it is upside down.
      const change = ((((roll - before + 180) % 360) + 360) % 360) - 180;
      before += change * (1 - Math.exp(-elapsed / SWING_MEMORY));
      if (Math.abs(change) > SWING && now - lastSwing > SWING_EVERY) {
        lastSwing = now;
        react({ kind: "balance" });
      }
      if (Math.abs(roll) < GENTLE) slid = false;
      if (Math.abs(roll) < STEEP) steepSince = 0;
      else if (!steepSince) steepSince = now;
      else if (!slid && now - steepSince > SLIDES_AFTER) {
        slid = true;
        tumbler.slide?.(roll > 0 ? 1 : -1);
      }
    }

    function onMotion(event: DeviceMotionEvent) {
      const { accelerationIncludingGravity: total, acceleration: linear } = event;
      if (document.hidden || total?.x == null || total.y == null) return;
      const now = performance.now();
      const elapsed = Math.min(now - lastEvent, 200);
      lastEvent = now;
      const orientation = screen.orientation?.angle ?? 0;
      reading = gravity(
        toScreen(total.x, total.y, orientation),
        linear?.x == null || linear.y == null ? null : toScreen(linear.x, linear.y, orientation),
        elapsed,
      );
      const { pull, push } = reading;
      const state = track(push.x * SHAKE_SCALE, push.y * SHAKE_SCALE, now);
      if (Math.hypot(push.x, push.y) > SHAKING) lastPush = now;
      if (body) {
        // Without motion there are no walls to hit: the shaking itself counts.
        if (reducedMotion.matches) shake(state);
        return;
      }
      if (state !== "calm") {
        begin(now);
        // Could not: it takes another shake to try again.
        if (!body) track = trackShaking(0, 0);
        return;
      }
      // Until it settles, a shake looks like a slope.
      if (now - lastPush < 250) return;
      const lean = reducedMotion.matches ? 0 : leanOf(pull);
      if (Math.abs(lean - goal) > 0.6) {
        goal = lean;
        run();
      }
      sway(pull, now, elapsed);
    }

    let settling: ReturnType<typeof setTimeout> | undefined;
    function onTurn() {
      gravity = trackGravity();
      before = null;
      slid = false;
      steepSince = 0;
      // The layout takes a moment to follow.
      clearTimeout(settling);
      settling = setTimeout(() => {
        if (body) return;
        rock();
        tumbler.turned();
      }, 350);
    }

    window.addEventListener("devicemotion", onMotion);
    screen.orientation?.addEventListener("change", onTurn);
    return () => {
      window.removeEventListener("devicemotion", onMotion);
      screen.orientation?.removeEventListener("change", onTurn);
      clearTimeout(settling);
      cancelAnimationFrame(frame);
      node.style.removeProperty("--pet-lean");
      if (body) {
        delete node.dataset.tumbling;
        hold(false);
        tumbler.end();
      }
    };
  }, [element, enabled]);
}

/** Nothing else may be moving it, and it does not come back from its last scene. */
export const canTumble = () => {
  const { mood, reaction } = usePet.getState();
  return mood !== "held" && reaction !== "death";
};
