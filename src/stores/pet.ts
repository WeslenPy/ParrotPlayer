import { create } from "zustand";
import { isAndroid } from "@/lib/platform";
import { REACTIONS, accepts, lookOf, moodOf, pickIdle } from "@/pet/habits";
import type { Facing, Look, Moment, Mood, Past, Reaction } from "@/pet/habits";
import type { Spot } from "@/pet/perches";
import { senseCollection, senseLibrary, sensePlayer, senseUi } from "@/pet/senses";
import { useCollection } from "./collection";
import { useLibrary } from "./library";
import { useOnline } from "./online";
import { currentTrack, usePlayer } from "./player";
import { usePreferences } from "./preferences";
import { useUi } from "./ui";

const SPOT_KEY = "parrotplayer.pet";
/** The magnifier is put away this long after the last key. */
const SEARCH_LINGER = 2000;
/** Clicks closer than this count as one series. */
const CLICK_SERIES = 600;
const TICKLE_CLICKS = 3;
const ANGRY_CLICKS = 6;
/** A click this soon after waking up is what woke it. */
const JUST_WOKE = 2500;
/** Pixels per second. */
const FAST_SCROLL = 6000;
/** After being put somewhere it stays there for a while. */
const STAY_PUT = 5 * 60_000;

interface PetState {
  /** False until the splash screen is gone. */
  ready: boolean;
  mood: Mood;
  reaction: Reaction | null;
  /** Moving by itself, on foot or in the air. */
  travel: "walk" | "fly" | null;
  look: Look;
  /** Changes with every look, to start its clips from the beginning. */
  sequence: number;
  facing: Facing;
  spot: Spot;
  /** True once it has flown in from the splash screen. */
  arrived: boolean;
}

function savedSpot(): Spot {
  try {
    const { perch, at } = JSON.parse(localStorage.getItem(SPOT_KEY) ?? "");
    if (typeof perch === "string" && at >= 0 && at <= 1) return { perch, at };
  } catch {
    // Nothing saved yet.
  }
  return { perch: "player", at: 0.94 };
}

export const usePet = create<PetState>(() => ({
  ready: false,
  mood: "idle",
  reaction: null,
  travel: null,
  look: { body: "still" },
  sequence: 0,
  facing: -1,
  spot: savedSpot(),
  arrived: false,
}));

const between = (min: number, max: number) => min + Math.random() * (max - min);

// What only matters to the timers, kept out of the store to avoid renders.
let held = false;
let searching = false;
let pointerDown = false;
let lastInput = Date.now();
let lastScroll = 0;
let wokeAt = 0;
let last: Past | null = null;
let lastIdle: Reaction | null = null;
let nextIdle = 0;
let nextStroll = Date.now() + between(45_000, 90_000);
let fleeing = false;
let clicks = 0;
let lastClick = 0;
let reactionTimer: ReturnType<typeof setTimeout> | undefined;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const TRAVEL_LOOKS: Record<"walk" | "fly", Look> = {
  walk: { body: "walk" },
  fly: { body: "fly", wings: "flap" },
};

/** Recomputes what it should be doing from the state of the app. */
function refresh(restart = false) {
  const player = usePlayer.getState();
  const library = useLibrary.getState();
  const before = usePet.getState();
  const mood = moodOf({
    held,
    loading: player.loading,
    searching,
    playing: player.playing,
    scanning: library.scanning,
    downloading: Object.keys(library.progress).length > 0,
    quietFor: Date.now() - lastInput,
    hour: new Date().getHours(),
  });
  let { reaction } = before;
  // Idle habits do not hold back what comes next.
  if (reaction && (held || (mood !== before.mood && REACTIONS[reaction].priority === 0))) {
    clearTimeout(reactionTimer);
    reaction = null;
  }
  const track = currentTrack(player);
  const look = held
    ? lookOf("held", { trackId: "", radio: false, volume: 1, muted: false })
    : before.travel
      ? TRAVEL_LOOKS[before.travel]
      : reaction
        ? REACTIONS[reaction]
        : lookOf(mood, {
            trackId: track?.id ?? "",
            radio: track?.source === "radio",
            // On Android the volume belongs to the system.
            volume: isAndroid ? 0.5 : player.volume,
            muted: player.muted,
          });
  const changed = restart || JSON.stringify(look) !== JSON.stringify(before.look);
  if (!changed && mood === before.mood && reaction === before.reaction) return;
  usePet.setState({
    mood,
    reaction,
    ...(changed && { look, sequence: before.sequence + 1 }),
  });
}

function react(moment: Moment | null) {
  if (!moment || document.hidden) return;
  const { kind, facing } = moment;
  const { mood, reaction } = usePet.getState();
  const now = Date.now();
  if (!accepts(kind, now, mood, reaction, last)) return;
  last = { kind, at: now };
  clearTimeout(reactionTimer);
  usePet.setState({ reaction: kind });
  if (facing) face(facing);
  refresh(true);
  reactionTimer = setTimeout(() => {
    usePet.setState({ reaction: null });
    if (kind === "startled") react({ kind: "yawn" });
    else refresh();
  }, REACTIONS[kind].ms);
}

/** Set by the component, the only one that knows where it is on the screen. */
let centerSide: () => Facing = () => 1;
export const setCenterSide = (side: () => Facing) => void (centerSide = side);

export function face(facing: Facing | "center") {
  usePet.setState({ facing: facing === "center" ? centerSide() : facing });
}

/** Click or tap on the parrot. */
export function pet() {
  const now = Date.now();
  clicks = now - lastClick < CLICK_SERIES ? clicks + 1 : 1;
  lastClick = now;
  if (now - wokeAt < JUST_WOKE) {
    wokeAt = 0;
    react({ kind: "startled" });
  } else if (clicks >= ANGRY_CLICKS) {
    clicks = 0;
    fleeing = true;
    react({ kind: "angry" });
  } else if (clicks >= TICKLE_CLICKS) react({ kind: "tickle" });
  else react({ kind: "pat" });
}

export function hold(value: boolean) {
  held = value;
  if (!value) nextStroll = Date.now() + STAY_PUT;
  refresh();
}

export function setTravel(travel: PetState["travel"]) {
  usePet.setState({ travel });
  refresh();
}

export function settle(spot: Spot) {
  usePet.setState({ spot });
  localStorage.setItem(SPOT_KEY, JSON.stringify(spot));
}

/**
 * Whether it is time to go elsewhere: "flee" to get away from the user, "walk"
 * to stay on the same perch.
 */
export function wantsToMove(): "flee" | "walk" | "anywhere" | null {
  const { mood, reaction, travel } = usePet.getState();
  if (reaction || travel || held) return null;
  if (fleeing) return "flee";
  const now = Date.now();
  if (!usePreferences.getState().petWanders || now < nextStroll) return null;
  if (pointerDown || now - lastScroll < 2000) return null;
  if (mood === "dancing") return "walk";
  return mood === "idle" ? "anywhere" : null;
}

export function moved() {
  fleeing = false;
  nextStroll = Date.now() + between(45_000, 90_000);
}

/** Starts paying attention to the app. Returns a function that stops it. */
export function startPet() {
  const scrolls = new WeakMap<EventTarget, { top: number; at: number }>();
  const abort = new AbortController();
  const options = { signal: abort.signal, passive: true, capture: true };

  function onInput() {
    const { mood } = usePet.getState();
    lastInput = Date.now();
    if (mood === "asleep") {
      wokeAt = lastInput;
      refresh();
      react({ kind: "wake" });
    } else if (mood === "sleepy") refresh();
  }

  for (const type of ["pointermove", "pointerdown", "keydown", "wheel"] as const) {
    window.addEventListener(type, onInput, options);
  }
  window.addEventListener("pointerdown", () => (pointerDown = true), options);
  for (const type of ["pointerup", "pointercancel"] as const) {
    window.addEventListener(type, () => (pointerDown = false), options);
  }
  document.addEventListener(
    "scroll",
    ({ target }) => {
      if (!(target instanceof Element)) return;
      const now = performance.now();
      const top = target.scrollTop;
      const before = scrolls.get(target);
      if (before && now - before.at < 30) return;
      scrolls.set(target, { top, at: now });
      lastScroll = Date.now();
      // A pause in between would make the speed meaningless.
      if (!before || now - before.at > 200 || top === before.top) return;
      const speed = ((top - before.top) / (now - before.at)) * 1000;
      if (Math.abs(speed) > FAST_SCROLL) react({ kind: "balance" });
      else react({ kind: speed > 0 ? "scroll-down" : "scroll-up" });
    },
    options,
  );

  const unsubscribe = [
    usePlayer.subscribe((now, before) => {
      const moment = sensePlayer(now, before);
      if (moment) react(moment);
      refresh();
    }),
    useCollection.subscribe((now, before) => react(senseCollection(now, before))),
    useLibrary.subscribe((now, before) => {
      react(senseLibrary(now, before));
      refresh();
    }),
    useOnline.subscribe(({ online }) => react({ kind: online ? "online" : "offline" })),
    usePreferences.subscribe((now, before) => {
      if (now.theme !== before.theme) {
        react({ kind: now.theme === "light" ? "theme-light" : "theme-dark" });
      }
    }),
    useUi.subscribe((now, before) => {
      if (now.search !== before.search) {
        clearTimeout(searchTimer);
        searching = now.search !== "";
        searchTimer = setTimeout(() => {
          searching = false;
          refresh();
        }, SEARCH_LINGER);
      }
      react(senseUi(now, before));
      refresh();
    }),
  ];

  const ticker = setInterval(() => {
    if (document.hidden) return;
    const wasAwake = usePet.getState().mood === "idle";
    refresh();
    const { mood, reaction, travel } = usePet.getState();
    if (wasAwake && mood === "sleepy") return react({ kind: "yawn" });
    const now = Date.now();
    if (mood !== "idle" || reaction || travel) nextIdle = now + between(6000, 14_000);
    else if (now >= nextIdle) {
      lastIdle = pickIdle(lastIdle, Math.random());
      react({ kind: lastIdle });
    }
  }, 1000);

  lastInput = Date.now();
  nextIdle = lastInput + between(6000, 14_000);
  refresh();

  return () => {
    abort.abort();
    unsubscribe.forEach((stop) => stop());
    clearInterval(ticker);
    clearTimeout(reactionTimer);
    clearTimeout(searchTimer);
    held = false;
    searching = false;
    usePet.setState({ reaction: null, travel: null });
  };
}
