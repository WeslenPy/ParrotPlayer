import { useEffect, useRef } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { REACTIONS } from "@/pet/habits";
import { trackShaking } from "@/pet/shake";
import { findPerches, flightPath, isFree, nearestSpot, peckPoints, pointOn } from "@/pet/perches";
import type { Perch, Point, Spot } from "@/pet/perches";
import {
  arrive,
  face,
  hold,
  moved,
  needsMusic,
  peckLater,
  pet,
  react,
  setCenterSide,
  setTravel,
  settle,
  shake,
  vent,
  usePet,
  visit,
  wantsToMove,
  wantsToPeck,
} from "@/stores/pet";
import { burden, useBelly, useOutfit, useCare } from "@/stores/pet-care";
import { Parrot } from "./parrot";
import { canTumble, usePhoneMotion } from "./phone-motion";

/** Pixels the pointer moves before a click becomes a drag. */
const DRAG_START = 6;
/** Held still for this long, it takes the user to its own screen. */
const LONG_PRESS = 600;
const WALK_SPEED = 70;
/** The end of a flight, when it brakes with its wings. */
const LANDING_MS = 700;
/** The perch moved a little: it goes along instead of flying. */
const NUDGE = 60;
const NUDGE_MS = 250;
/** Shorter ways, on the same perch, are walked. */
const MAX_WALK = 260;
/** Places it considers on each perch when it strolls. */
const PLACES = 16;
/** How far the eyes notice the pointer, and how much they turn. */
const SIGHT = 360;
const GAZE = 13;
/** When the beak hits, as in the clip pet-peck-down of pet.css. */
const PECKS = [0.38, 0.5, 0.62, 0.74];

/** The button gives way at each peck. */
const PECKED: Keyframe[] = [
  { transform: "none", offset: 0 },
  ...PECKS.flatMap((hit) => [
    { transform: "none", offset: hit - 0.03 },
    { transform: "translateY(2px) scale(0.9)", offset: hit },
    { transform: "none", offset: hit + 0.04 },
  ]),
  { transform: "none", offset: 1 },
];

/** Sliding down a slope: pixels per second. */
const SLIDE_SPEED = 320;

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

/**
 * Moves the parrot around. The position is written straight to the element:
 * it changes every frame while dragging and nothing else depends on it.
 */
function createMotion(layer: HTMLElement, element: HTMLElement) {
  const root = layer.closest("[data-slot=sheet-content]") ?? document.getElementById("root")!;
  let point: Point = { x: 0, y: 0 };
  /** Where it stands or is heading to. */
  let target: Point | null = null;
  let flight: Animation | null = null;
  let landing: ReturnType<typeof setTimeout> | undefined;
  /** Away from its spot to peck the play button. */
  let errand: "going" | "pecking" | null = null;
  let pecked: Animation | undefined;

  const width = () => element.offsetWidth;
  const height = () => element.offsetHeight;
  const transform = ({ x, y }: Point) =>
    `translate(${x - width() / 2}px, ${y - height() * 0.99}px)`;

  function place(to: Point) {
    point = to;
    element.style.transform = transform(to);
  }

  /** Stops wherever it is. */
  function halt() {
    clearTimeout(landing);
    if (!flight) return;
    const box = element.getBoundingClientRect();
    const area = layer.getBoundingClientRect();
    flight.onfinish = null;
    flight.cancel();
    flight = null;
    place({ x: box.left - area.left + box.width / 2, y: box.top - area.top + box.height * 0.99 });
  }

  /** How far it goes on foot; less with weight to carry. */
  const reach = () => MAX_WALK * (1 - burden() / 2);

  const perches = () => findPerches(root, layer.getBoundingClientRect(), width(), height());

  function resolve(spot: Spot): Point {
    const all = perches();
    const perch = all.find((p) => p.id === spot.perch);
    if (perch) return pointOn(perch, spot.at, width());
    // The perch is gone. It is not forgotten: it goes back if it reappears.
    const nearest = target
      ? nearestSpot(all, point, width())
      : { perch: "player", at: spot.at };
    return pointOn(perchAt(all, nearest), nearest.at, width());
  }

  const perchAt = (all: Perch[], spot: Spot) => all.find((p) => p.id === spot.perch) ?? all[0];

  /** Looks towards the content when it stops by the edge. */
  function lookInwards() {
    const share = point.x / layer.clientWidth;
    if (share > 0.75) face(-1);
    else if (share < 0.25) face(1);
  }

  function go(to: Point, flying = false) {
    halt();
    target = to;
    const from = point;
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    if (reducedMotion.matches || distance < 2) {
      place(to);
      lookInwards();
      return;
    }
    const walking = !flying && Math.abs(to.y - from.y) < 4 && distance <= reach();
    const path = walking ? [from, to] : flightPath(from, to, height());
    const duration = walking
      ? (distance / (WALK_SPEED * (1 - burden() * 0.55))) * 1000
      : Math.min(Math.max(distance * 3, 1200), 2800) * (1 + burden() * 0.6);
    if (!flying && !walking && distance < NUDGE) {
      flight = element.animate([{ transform: transform(from) }, { transform: transform(to) }], {
        duration: NUDGE_MS,
        easing: "ease-out",
      });
      flight.onfinish = () => {
        flight = null;
        place(to);
      };
      element.style.transform = transform(to);
      return;
    }
    if (Math.abs(to.x - from.x) > 4) face(to.x > from.x ? 1 : -1);
    setTravel(walking ? "walk" : "fly");
    if (!walking) landing = setTimeout(() => setTravel("land"), duration - LANDING_MS);
    flight = element.animate(path.map((p) => ({ transform: transform(p) })), duration);
    flight.onfinish = () => {
      flight = null;
      place(to);
      setTravel(null);
      lookInwards();
      arrive();
    };
    // Where it ends up even if the animation is dropped.
    element.style.transform = transform(to);
  }

  /** Follows the perch when the layout changes. */
  function follow() {
    const to = resolve(usePet.getState().spot);
    if (!target || Math.hypot(to.x - target.x, to.y - target.y) > 1) go(to);
  }

  /** Stays on a perch that scrolls, without a delay. */
  function ride() {
    if (flight || !target || errand) return;
    const { spot } = usePet.getState();
    const perch = perches().find((p) => p.id === spot.perch);
    if (!perch) return;
    const to = pointOn(perch, spot.at, width());
    // Further away it was not standing there.
    if (Math.abs(to.x - point.x) > 1 || Math.abs(to.y - point.y) > height() * 2) return;
    target = to;
    place(to);
  }

  function stroll(kind: "flee" | "walk" | "anywhere") {
    moved();
    if (reducedMotion.matches) return;
    const area = layer.getBoundingClientRect();
    const all = perches();
    const { spot } = usePet.getState();
    const here = perchAt(all, all.some((p) => p.id === spot.perch) ? spot : nearestSpot(all, point, width()));
    const free = (at: Point) => isFree(at, area, width(), height());
    const limit = kind === "walk" ? reach() : Infinity;
    const candidates = (kind === "walk" ? [here] : all)
      .flatMap((perch) =>
        Array.from({ length: PLACES }, (_, i) => {
          const at = (i + Math.random()) / PLACES;
          const to = pointOn(perch, at, width());
          const distance = Math.hypot(to.x - point.x, to.y - point.y);
          // It flees as far as it can; a stroll goes anywhere.
          const order = kind === "flee" ? -distance : Math.random();
          return { spot: { perch: perch.id, at }, to, distance, order };
        }),
      )
      .filter(({ distance }) => distance > 40 && distance <= limit)
      .sort((a, b) => a.order - b.order);
    // On phones a list may fill the screen with controls. Covering another one
    // is no worse than staying, and better than always covering the same.
    const choice = candidates.find(({ to }) => free(to)) ?? (free(point) ? undefined : candidates[0]);
    if (!choice) return;
    settle(choice.spot);
    go(choice.to, kind === "flee");
  }

  const playButton = () => root.querySelector<HTMLElement>("[data-peck]");

  function peckingPlaces(): Point[] {
    const button = playButton();
    if (!button) return [];
    return peckPoints(button.getBoundingClientRect(), layer.getBoundingClientRect(), width(), height());
  }

  /** Goes to the play button. Its spot does not change: it returns there later. */
  function askForMusic() {
    peckLater();
    if (reducedMotion.matches) return;
    const area = layer.getBoundingClientRect();
    const distance = (to: Point) => Math.hypot(to.x - point.x, to.y - point.y);
    const places = peckingPlaces().sort((a, b) => distance(a) - distance(b));
    const to = places.find((place) => isFree(place, area, width(), height())) ?? places[0];
    if (!to) return;
    errand = "going";
    go(to);
  }

  function endErrand() {
    errand = null;
    pecked?.cancel();
    pecked = undefined;
  }

  /** Next step of the errand. Once it ends, follow() takes it back. */
  function runErrand() {
    const { reaction } = usePet.getState();
    if (errand === "pecking") {
      if (reaction !== "peck-play") endErrand();
      return;
    }
    // Catching its breath, for example.
    if (flight || reaction) return;
    const button = playButton();
    // The layout may have changed on the way.
    const there = peckingPlaces().some((to) => Math.hypot(to.x - point.x, to.y - point.y) < 4);
    if (!button || !there || !needsMusic()) return endErrand();
    const box = button.getBoundingClientRect();
    const middle = box.left + box.width / 2 - layer.getBoundingClientRect().left;
    if (!react({ kind: "peck-play", facing: middle > point.x ? 1 : -1 })) return endErrand();
    errand = "pecking";
    pecked = button.animate(PECKED, REACTIONS["peck-play"].ms);
  }

  setCenterSide(() => (point.x < layer.clientWidth / 2 ? 1 : -1));

  return {
    place,
    halt,
    follow,
    ride,
    stroll,
    askForMusic,
    runErrand,
    endErrand,
    away: () => errand !== null,
    position: () => point,
    busy: () => flight !== null,
    /** Lands on the closest perch. */
    drop() {
      const spot = nearestSpot(perches(), point, width());
      settle(spot);
      go(resolve(spot));
    },
    /** Slides to the end of its perch. */
    slide(side: 1 | -1) {
      if (flight || errand || reducedMotion.matches) return;
      const spot = { ...usePet.getState().spot, at: side > 0 ? 1 : 0 };
      if (!perches().some((perch) => perch.id === spot.perch)) return;
      const from = point;
      const to = resolve(spot);
      const distance = Math.abs(to.x - from.x);
      if (distance < 8) return;
      settle(spot);
      target = to;
      react({ kind: "balance" });
      flight = element.animate([{ transform: transform(from) }, { transform: transform(to) }], {
        duration: 300 + (distance / SLIDE_SPEED) * 1000,
        easing: "cubic-bezier(0.5, 0, 0.8, 0.6)",
      });
      flight.onfinish = () => {
        flight = null;
        place(to);
      };
      element.style.transform = transform(to);
    },
    /** Appears in place, or flies in from the splash screen the first time. */
    enter() {
      const to = resolve(usePet.getState().spot);
      if (usePet.getState().arrived || reducedMotion.matches) {
        target = to;
        place(to);
        lookInwards();
      } else {
        place({ x: layer.clientWidth / 2, y: layer.clientHeight / 2 + height() / 2 });
        go(to);
      }
      usePet.setState({ arrived: true });
    },
    dispose() {
      endErrand();
      clearTimeout(landing);
      if (flight) {
        flight.onfinish = null;
        flight.cancel();
      }
      setTravel(null);
    },
  };
}

/** Degrees the head turns at most, and at which scroll speed, in pixels per second. */
const TILT = 17;
const TILT_SPEED = 1800;
/** Time constants, in ms: to forget the scroll and to turn the head. */
const TILT_FADE = 260;
const TILT_LAG = 130;

/**
 * Leans the head with the scroll. The speed arrives in bursts, one per event,
 * so it goes through two filters: the head neither jumps nor changes pace.
 */
function useScrollTilt(element: { current: HTMLElement | null }) {
  useEffect(() => {
    const tops = new WeakMap<Element, number>();
    let frame = 0;
    let last = 0;
    /** Pixels scrolled since the last frame. */
    let pending = 0;
    let speed = 0;
    let angle = 0;

    function step(now: number) {
      const elapsed = Math.min(Math.max(now - last, 1), 50);
      last = now;
      const fade = Math.exp(-elapsed / TILT_FADE);
      speed = speed * fade + ((pending / elapsed) * 1000) * (1 - fade);
      pending = 0;
      const goal = TILT * Math.tanh(speed / TILT_SPEED);
      angle += (goal - angle) * (1 - Math.exp(-elapsed / TILT_LAG));
      const resting = Math.abs(angle) < 0.05 && Math.abs(goal) < 0.05;
      if (resting) speed = angle = 0;
      element.current?.style.setProperty("--pet-tilt", `${angle.toFixed(2)}deg`);
      frame = resting ? 0 : requestAnimationFrame(step);
    }

    function onScroll({ target }: Event) {
      if (!(target instanceof Element) || reducedMotion.matches) return;
      const top = target.scrollTop;
      // A list seen for the first time was at the top, unless it was sent far.
      pending += top - (tops.get(target) ?? (top < 200 ? 0 : top));
      tops.set(target, top);
      if (pending && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(step);
      }
    }

    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      cancelAnimationFrame(frame);
    };
  }, [element]);
}

/** How red it is: at once when it rages, then less and less until it forgives. */
export function useTemper(): "raging" | "angry" | undefined {
  const raging = usePet((s) => s.look.props?.split(" ").includes("rage"));
  const angry = useCare((s) => s.angry);
  return raging ? "raging" : angry ? "angry" : undefined;
}

/** Turns the eyes to the mouse when it is around. */
export function useGaze(element: { current: HTMLElement | null }) {
  useEffect(() => {
    let frame = 0;
    function onMove(event: globalThis.PointerEvent) {
      if (event.pointerType !== "mouse" || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const node = element.current;
        if (!node) return;
        const box = node.getBoundingClientRect();
        const { facing } = usePet.getState();
        const dx = event.clientX - (box.left + box.width * (facing === 1 ? 0.63 : 0.37));
        const dy = event.clientY - (box.top + box.height * 0.35);
        const distance = Math.hypot(dx, dy);
        const turn = distance > SIGHT ? 0 : GAZE / Math.max(distance, 30);
        node.style.setProperty("--pet-gaze-x", `${dx * turn * facing}px`);
        node.style.setProperty("--pet-gaze-y", `${dy * turn}px`);
      });
    }
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [element]);
}

/**
 * The parrot that lives in the app. Purely decorative. What it does is decided
 * in src/pet/habits.ts and src/stores/pet.ts; this draws it and moves it.
 */
export function Pet() {
  const layer = useRef<HTMLDivElement>(null);
  const element = useRef<HTMLDivElement>(null);
  const motion = useRef<ReturnType<typeof createMotion>>(null);
  const longPress = useRef<ReturnType<typeof setTimeout>>(undefined);
  const press = useRef<{ x: number; y: number; from: Point; dragging: boolean; track: ReturnType<typeof trackShaking> } | null>(null);
  const look = usePet((s) => s.look);
  const sequence = usePet((s) => s.sequence);
  const facing = usePet((s) => s.facing);
  const reaction = usePet((s) => s.reaction);
  const ms = usePet((s) => s.ms);
  const held = usePet((s) => s.mood === "held");
  const outfit = useOutfit();
  const belly = useBelly();
  const temper = useTemper();
  useGaze(element);
  useScrollTilt(element);
  const tumbling = useRef(false);
  usePhoneMotion(element, () => ({
    begin() {
      if (press.current?.dragging || !canTumble()) return null;
      clearTimeout(longPress.current);
      press.current = null;
      tumbling.current = true;
      motion.current!.endErrand();
      motion.current!.halt();
      setTravel(null);
      return motion.current!.position();
    },
    bounds() {
      const { offsetWidth: width, offsetHeight: height } = element.current!;
      const { clientWidth, clientHeight } = layer.current!;
      return { left: width * 0.4, right: clientWidth - width * 0.4, top: height, bottom: clientHeight };
    },
    move: (to) => motion.current!.place(to),
    end() {
      tumbling.current = false;
      // Gone together with the screen, there is nowhere to land.
      if (!element.current) return;
      motion.current!.drop();
      vent();
    },
    slide: (side) => motion.current!.slide(side),
    turned() {
      if (press.current?.dragging) return;
      motion.current!.follow();
      vent();
    },
  }));

  useEffect(() => {
    const current = createMotion(layer.current!, element.current!);
    motion.current = current;
    current.enter();
    // Perches move for many reasons: window, panels, player, sheets sliding in.
    const timer = setInterval(() => {
      if (document.hidden || press.current?.dragging || tumbling.current) return;
      if (current.away()) return current.runErrand();
      if (!current.busy() && wantsToPeck()) return current.askForMusic();
      const wish = current.busy() ? null : wantsToMove();
      if (wish) current.stroll(wish);
      else current.follow();
    }, 400);
    const onScroll = () => {
      if (!press.current?.dragging && !tumbling.current) current.ride();
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      clearInterval(timer);
      clearTimeout(longPress.current);
      document.removeEventListener("scroll", onScroll, { capture: true });
      current.dispose();
      if (press.current?.dragging) hold(false);
      press.current = null;
    };
  }, []);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || press.current || tumbling.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {
      x: event.clientX,
      y: event.clientY,
      from: motion.current!.position(),
      dragging: false,
      track: trackShaking(event.clientX, event.clientY),
    };
    longPress.current = setTimeout(() => {
      press.current = null;
      visit();
    }, LONG_PRESS);
  }

  function onPointerMove(event: PointerEvent) {
    const start = press.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!start.dragging) {
      if (Math.hypot(dx, dy) < DRAG_START) return;
      clearTimeout(longPress.current);
      start.dragging = true;
      motion.current!.endErrand();
      motion.current!.halt();
      start.from = motion.current!.position();
      setTravel(null);
      hold(true);
    }
    motion.current!.place({ x: start.from.x + dx, y: start.from.y + dy });
    shake(start.track(event.clientX, event.clientY, event.timeStamp));
  }

  function onPointerEnd(event: PointerEvent) {
    clearTimeout(longPress.current);
    const start = press.current;
    if (!start) return;
    press.current = null;
    if (start.dragging) {
      hold(false);
      motion.current!.drop();
      // Without a flight there is no landing to wait for.
      vent();
    } else if (event.type === "pointerup") pet();
  }

  return (
    <div ref={layer} className="pet-layer" aria-hidden>
      <div
        ref={element}
        className="pet"
        data-held={held || undefined}
        data-temper={temper}
        style={{ "--pet-ms": `${reaction ? ms : 1000}ms` } as CSSProperties}
        // Keeps the focus where it is, such as in the search field.
        onMouseDown={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <div className="pet-flip" data-facing={facing}>
          <Parrot key={sequence} look={look} outfit={outfit} belly={belly} />
        </div>
      </div>
    </div>
  );
}
