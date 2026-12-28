import { create } from "zustand";
import { isAndroid } from "@/lib/platform";
import { excessOf, heardTime, isBroke, refusal, spiritOf } from "@/pet/care";
import type { Food } from "@/pet/care";
import type { Shaken } from "@/pet/shake";
import { HELD, JOY, REACTIONS, accepts, attempt, crossly, enraged, isMeal, isResting, loadOf, lookOf, mayAskForMusic, moodOf, noticesInBed, perform, pickIdle, stow, wearied, weigh } from "@/pet/habits";
import type { Facing, Look, Moment, Mood, Past, Reaction } from "@/pet/habits";
import type { Spot } from "@/pet/perches";
import { styleOf } from "@/pet/styles";
import { hears, senseCollection, senseLibrary, sensePlayer, senseUi } from "@/pet/senses";
import { useCollection } from "./collection";
import { useLibrary } from "./library";
import { useOnline } from "./online";
import { age, build, burden, calmDown, cheer, condition, eat, enrage, isWeary, listen, setAsleep, spend, useCare } from "./pet-care";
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
/** Pixels per second. */
const FAST_SCROLL = 6000;
/** The headphones go back to the pocket after this long without music. */
const PUT_AWAY = 10_000;
/** Sooner after the splash screen, where it wears them. */
const PUT_AWAY_FIRST = 4000;
/** Buffering in the middle of a track goes unnoticed for this long. */
const STALL = 800;
/** A jump to another position is followed by buffering that is expected. */
const AFTER_SEEK = 5000;
/** After being put somewhere it stays there for a while. */
const STAY_PUT = 5 * 60_000;
/** Without seeds and music, it pecks the play button this soon and this often. */
const PECK_FIRST = [5000, 10_000] as const;
const PECK_AGAIN = [25_000, 45_000] as const;

interface PetState {
  /** False until the splash screen is gone. */
  ready: boolean;
  mood: Mood;
  reaction: Reaction | null;
  /** How long the reaction lasts; it takes longer when tired. */
  ms: number;
  /** Moving by itself, on foot or in the air. */
  travel: "walk" | "fly" | "land" | null;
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
  ms: 1000,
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
let hearing = false;
/** Whether the headphones are on; it arrives with them, as in the icon. */
let wearing = true;
let lastMusic = 0;
/** When the clock of the track was last seen moving. */
let lastClock = 0;
/** The meal it is having cures it. */
let healing = false;
/** The meal it is having is more than it needed. */
let overeating = false;
/** When its tiredness was last worked out. */
let tiredAt = Date.now();
let lastSeek = 0;
let stallTimer: ReturnType<typeof setTimeout> | undefined;
let lastInput = Date.now();
let lastScroll = 0;
let last: Past | null = null;
let lastIdle: Reaction | null = null;
let nextIdle = 0;
let nextStroll = Date.now() + between(45_000, 90_000);
/** When it goes to the play button; zero while it does not need music. */
let nextPeck = 0;
let fleeing = false;
let clicks = 0;
/** Whether it was tired when the reaction began, so that it does not change half way. */
let reactsWeary = false;
let reactsCross = false;
let shaken: Shaken = "calm";
/** Furious from being shaken until it has run away. */
let raging = false;
/** What it does once it is back on a perch. */
let aftermath: Reaction | null = null;
/** Last time that being touched made it happier. */
let lastCaress = 0;
let lastClick = 0;
let reactionTimer: ReturnType<typeof setTimeout> | undefined;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

/** Being shaken takes longer to forgive than a few clicks. */
const SHAKEN_GRUDGE = 25_000;
const SHAKEN_JOY = -25;

/** Being touched all the time is not worth more. */
const CARESS_EVERY = 20_000;

/** The ticker does not run this rarely unless the app is hidden or turned off. */
const TIRE_GAP = 5000;

const TRAVEL_LOOKS: Record<"walk" | "fly" | "land", Look> = {
  walk: { body: "walk" },
  fly: { body: "fly", wings: "flap" },
  land: { body: "land", wings: "brake" },
};

/** Recomputes what it should be doing from the state of the app. */
function refresh(restart = false) {
  const player = usePlayer.getState();
  const library = useLibrary.getState();
  const before = usePet.getState();
  const mood = moodOf({
    held,
    inBed: useCare.getState().asleep,
    waiting: player.loading || (player.playing && !hearing),
    searching,
    condition: condition(),
    exhausted: useCare.getState().exhausted,
    hearing,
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
  const pose = held
    ? HELD[shaken]
    : before.travel && reaction !== "death"
      ? TRAVEL_LOOKS[before.travel]
      : reaction
        ? perform(reaction, reactsWeary, reactsCross)
        : lookOf(mood, {
            trackId: track?.id ?? "",
            style: track ? styleOf(track) : null,
            radio: track?.source === "radio",
            // On Android the volume belongs to the system.
            volume: isAndroid ? 0.5 : player.volume,
            muted: player.muted,
          });
  // Its own weight does not matter while it is carried.
  const paced = !reaction && (before.travel === "walk" || mood === "dancing");
  const worn = held || (!reaction && !before.travel && isResting(mood));
  const { angry, joy } = useCare.getState();
  let felt = pose;
  // In the air the reaction does not show.
  if ((!reaction || before.travel) && !held) {
    if (angry) felt = crossly(pose);
    else if (mood === "idle" && !before.travel && spiritOf(joy) === "sad") felt = { ...pose, head: "down", eyes: "half" };
  }
  if (raging && angry) felt = enraged(felt);
  const spent = worn && isWeary() ? wearied(felt) : felt;
  const weighed = held || reaction === "death" ? spent : weigh(spent, build(), paced, isWeary());
  const look = wearing ? weighed : stow(weighed);
  const changed = restart || JSON.stringify(look) !== JSON.stringify(before.look);
  if (!changed && mood === before.mood && reaction === before.reaction) return;
  usePet.setState({
    mood,
    reaction,
    ...(changed && { look, sequence: before.sequence + 1 }),
  });
}

/** What just happened makes it happier or sadder. */
function feel(kind: Reaction, now: number) {
  const points = JOY[kind];
  if (!points || (points > 0 && reactsCross)) return;
  if (kind === "pat" || kind === "tickle" || kind === "comfort") {
    if (now - lastCaress < CARESS_EVERY) return;
    lastCaress = now;
  }
  cheer(points);
}

/** Returns whether it did react. */
export function react(moment: Moment | null): boolean {
  if (!moment || document.hidden) return false;
  const { facing } = moment;
  const weary = isWeary();
  const kind = attempt(moment.kind, build(), weary);
  if (useCare.getState().asleep && !noticesInBed(kind)) return false;
  const { mood, reaction } = usePet.getState();
  const now = Date.now();
  if (!accepts(kind, now, mood, reaction, last)) return false;
  if (kind === "phones-on") wearing = true;
  if (kind === "phones-off" || kind === "goodnight-phones") wearing = false;
  last = { kind, at: now };
  clearTimeout(reactionTimer);
  // Food makes peace.
  if (isMeal(kind)) calmDown();
  reactsWeary = weary;
  reactsCross = useCare.getState().angry;
  const { ms } = perform(kind, weary, reactsCross);
  usePet.setState({ reaction: kind, ms });
  if (facing) face(facing);
  refresh(true);
  feel(kind, now);
  reactionTimer = setTimeout(() => {
    // Without a reaction the app takes it away. Next time it flies in again.
    usePet.setState(kind === "death" ? { reaction: null, arrived: false } : { reaction: null });
    const healed = healing;
    healing = false;
    const overate = overeating;
    overeating = false;
    if (kind === "goodnight-phones" && useCare.getState().asleep) react({ kind: "goodnight" });
    else if (kind === "startled") react({ kind: "yawn" });
    else if (healed) react({ kind: "healed" });
    else if (kind === "eat-pepper") react({ kind: "spicy" });
    else if (overate) react({ kind: "stuffed" });
    // The music may have begun while it was putting the headphones on.
    else if (kind === "phones-on" && hearing) react({ kind: "start" });
    else refresh();
  }, ms);
  return true;
}

/** Turned on again before it was gone. */
function revive() {
  clearTimeout(reactionTimer);
  usePet.setState({ reaction: null });
  refresh(true);
  react({ kind: "startled" });
}

/** Puts the headphones on for the music and back in the pocket after it. */
function mindPhones() {
  if (useCare.getState().asleep) {
    // It arrives with them even if it was left sleeping.
    if (wearing && !usePet.getState().reaction) {
      wearing = false;
      refresh();
    }
    return;
  }
  const { playing, loading } = usePlayer.getState();
  const { mood, reaction, travel } = usePet.getState();
  const sick = condition() === "sick";
  if ((playing || loading) && !sick) {
    lastMusic = Date.now();
    if (!wearing && !travel) react({ kind: "phones-on" });
  } else if (wearing && !reaction && !travel && (sick || Date.now() - lastMusic > PUT_AWAY)) {
    if (isResting(mood) || mood === "sick") react({ kind: "phones-off" });
  }
}

/** Set by the component, the only one that knows where it is on the screen. */
let centerSide: () => Facing = () => 1;
export const setCenterSide = (side: () => Facing) => void (centerSide = side);

export function face(facing: Facing | "center") {
  usePet.setState({ facing: facing === "center" ? centerSide() : facing });
}

/** Gives it food. Returns whether it ate. */
export function serve(food: Food): boolean {
  if (useCare.getState().asleep) return false;
  age();
  const reason = refusal(useCare.getState(), food);
  if (reason === "full") react({ kind: "refuse" });
  // It pays only for what it gets to eat.
  if (reason || !react({ kind: `eat-${food.id}`, facing: 1 })) return false;
  healing = condition() === "sick";
  overeating = excessOf(useCare.getState(), food) > 0;
  eat(food);
  refresh();
  return true;
}

/** Returns whether it went to bed; sick or busy eating it does not. */
export function putToBed(): boolean {
  age();
  if (condition() === "sick" || !react({ kind: wearing ? "goodnight-phones" : "goodnight" })) return false;
  fleeing = false;
  calmDown();
  setAsleep(true);
  return true;
}

export function getUp() {
  lastInput = Date.now();
  // Still yawning it has no mask to take off.
  const { reaction } = usePet.getState();
  const dozing = reaction === "doze" || reaction?.startsWith("goodnight");
  setAsleep(false);
  react({ kind: dozing ? "startled" : "wake-up" });
}

/** Whether it sleeps, put to bed or dozed off by itself. */
export function useSleeping(): boolean {
  const inBed = useCare((s) => s.asleep);
  const dozed = usePet((s) => s.mood === "asleep");
  return inBed || dozed;
}

/** Opens its own screen. */
export function visit() {
  useUi.setState({ view: { name: "pet" }, playerOpen: false, queueOpen: false });
}

/** Click or tap on the parrot. */
export function pet() {
  if (useCare.getState().asleep) return getUp();
  // The same touch has just woken it: it gets to finish waking up.
  const { reaction } = usePet.getState();
  if (reaction === "wake" || reaction === "wake-up" || reaction === "startled") return;
  const now = Date.now();
  clicks = now - lastClick < CLICK_SERIES ? clicks + 1 : 1;
  lastClick = now;
  if (condition() === "sick") react({ kind: "pat" });
  else if (useCare.getState().angry) {
    // Insisting only makes it last.
    enrage();
    if (usePet.getState().reaction !== "angry") react({ kind: "sulk" });
  } else if (clicks >= ANGRY_CLICKS) {
    clicks = 0;
    fleeing = true;
    enrage();
    react({ kind: "angry" });
  } else if (clicks >= TICKLE_CLICKS) react({ kind: "tickle" });
  else react({ kind: spiritOf(useCare.getState().joy) === "sad" ? "comfort" : "pat" });
}

/** Lost a feather of its tail to the user. Returns whether it noticed. */
export function pluck(): boolean {
  // Nobody sleeps through this either.
  if (useCare.getState().asleep) setAsleep(false);
  if (!react({ kind: "plucked" })) return false;
  clicks = 0;
  raging = true;
  enrage(SHAKEN_GRUDGE);
  return true;
}

export function hold(value: boolean) {
  // Let go: it has something to say about it, but only after it lands.
  aftermath = value || shaken === "calm" ? null : shaken;
  shaken = "calm";
  held = value;
  // The phone may have done it, without a touch.
  lastInput = Date.now();
  if (!value) nextStroll = Date.now() + STAY_PUT;
  refresh();
}

/** How the user is holding it. */
export function shake(state: Shaken) {
  if (!held || state === shaken) return;
  shaken = state;
  if (state === "furious") {
    // Nobody sleeps through this.
    if (useCare.getState().asleep) setAsleep(false);
    fleeing = true;
    raging = true;
    enrage(SHAKEN_GRUDGE);
    cheer(SHAKEN_JOY);
  }
  refresh();
}

/** The place where it stands moved with it: it finds its balance once it is still. */
export function rock() {
  aftermath ??= "balance";
}

/** Lets out what it thinks of having been shaken. Returns whether it did. */
export function vent(): boolean {
  if (!aftermath || held || usePet.getState().travel) return false;
  const kind = aftermath;
  aftermath = null;
  return react({ kind });
}

export function setTravel(travel: PetState["travel"]) {
  usePet.setState({ travel });
  refresh();
}

/** Got somewhere by itself. */
export function arrive() {
  if (vent()) return;
  // It got away: that is the end of it, though the grudge remains.
  if (!fleeing) raging = false;
  if (loadOf(build()).winded) react({ kind: "pant" });
}

/** How hard it is working, next to a dance; negative while it rests. */
function effort(): number {
  const { mood, reaction, travel } = usePet.getState();
  if (held) return -1;
  if (travel) return travel === "fly" ? 2 : 1.5;
  if (mood === "asleep") return -3;
  return mood === "dancing" && reaction !== "pant" ? 1 : -1;
}

/** Tires it out or lets it recover. The heavier, the sooner it gets out of breath. */
function tire(now: number) {
  const elapsed = now - tiredAt;
  tiredAt = now;
  const wasWeary = isWeary();
  // After a gap nobody was watching, so it had a rest.
  spend(elapsed, elapsed > TIRE_GAP ? -1 : effort());
  if (!wasWeary && isWeary() && !useCare.getState().exhausted) react({ kind: "pant" });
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
  // Flying takes too much of it.
  if (build() === "round") return mood === "dancing" || mood === "idle" || mood === "hungry" ? "walk" : null;
  // It mostly dances where it is, but not for the whole playlist.
  if (mood === "dancing") return Math.random() < 0.4 ? "anywhere" : "walk";
  return mood === "idle" || mood === "hungry" ? "anywhere" : null;
}

export function moved() {
  fleeing = false;
  // The heavier, the lazier.
  nextStroll = Date.now() + between(45_000, 90_000) * (1 + burden());
}

/** Out of seeds and in silence, which is what earns them. */
export function needsMusic(): boolean {
  const { playing, loading } = usePlayer.getState();
  return (
    isBroke(useCare.getState()) &&
    usePreferences.getState().petWanders &&
    !playing &&
    !loading &&
    mayAskForMusic(usePet.getState().mood)
  );
}

/** Whether it is time to go and peck the play button. */
export function wantsToPeck(): boolean {
  const { reaction, travel } = usePet.getState();
  const now = Date.now();
  if (!nextPeck || now < nextPeck || reaction || travel || held || fleeing) return false;
  return !pointerDown && now - lastScroll >= 2000 && needsMusic();
}

/** Schedules the next time, whether or not it gets to the button. */
export const peckLater = () => void (nextPeck = Date.now() + between(...PECK_AGAIN));

/** Music that is really heard earns seeds. */
function earnSeeds(position: number, before: number, heard: boolean) {
  if (position === before) return;
  const now = Date.now();
  const elapsed = now - lastClock;
  lastClock = now;
  if (!heard || !hearing) return;
  const { muted, volume } = usePlayer.getState();
  // On Android the volume belongs to the system.
  if (!muted && (isAndroid || volume > 0)) listen(heardTime(position - before, elapsed));
}

/** Starts paying attention to the app. Returns a function that stops it. */
export function startPet() {
  const scrolls = new WeakMap<EventTarget, { top: number; at: number }>();
  const abort = new AbortController();
  const options = { signal: abort.signal, passive: true, capture: true };

  function onInput({ target }: Event) {
    const { mood } = usePet.getState();
    // The button wakes it on click. Awake any sooner, that click would put it to bed.
    if (mood === "asleep" && target instanceof Element && target.closest("[data-pet-bed]")) return;
    lastInput = Date.now();
    if (useCare.getState().asleep) return;
    if (mood === "asleep") {
      const dozing = usePet.getState().reaction === "doze";
      refresh();
      react({ kind: dozing ? "startled" : "wake" });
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
      // At ordinary speeds only the head follows; see src/components/pet/pet.tsx.
      const speed = (Math.abs(top - before.top) / (now - before.at)) * 1000;
      if (speed > FAST_SCROLL) react({ kind: "balance" });
    },
    options,
  );

  const unsubscribe = [
    usePlayer.subscribe((now, before) => {
      const heard = hearing;
      hearing = hears(hearing, now, before);
      earnSeeds(now.position, before.position, heard);
      const moment = sensePlayer(now, before, heard);
      if (moment?.kind === "seek") lastSeek = Date.now();
      react(moment);
      if (heard && !hearing) {
        clearTimeout(stallTimer);
        const { key } = now.items[now.index] ?? {};
        const same = key === before.items[before.index]?.key;
        // The stream ran dry, if it is still waiting for the same track by then.
        if (same && now.loading && Date.now() - lastSeek > AFTER_SEEK) {
          stallTimer = setTimeout(() => {
            const { items, index, loading } = usePlayer.getState();
            if (!hearing && loading && items[index]?.key === key) react({ kind: "cut" });
          }, STALL);
        }
      }
      mindPhones();
      if (hearing && !heard) react({ kind: "start" });
      refresh();
    }),
    useCollection.subscribe((now, before) => react(senseCollection(now, before))),
    useLibrary.subscribe((now, before) => {
      react(senseLibrary(now, before));
      refresh();
    }),
    useCare.subscribe(() => refresh()),
    useOnline.subscribe(({ online }) => react({ kind: online ? "online" : "offline" })),
    usePreferences.subscribe((now, before) => {
      if (before.pet && !now.pet) react({ kind: "death" });
      else if (!before.pet && now.pet) revive();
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

  // The mood may change between ticks too, so it is compared with the last one seen here.
  let moodBefore = usePet.getState().mood;
  const ticker = setInterval(() => {
    age();
    if (document.hidden) return;
    mindPhones();
    tire(Date.now());
    const { reaction: busy, travel: going } = usePet.getState();
    if (!held && !aftermath && !fleeing && !busy && !going) raging = false;
    refresh();
    if (!needsMusic()) nextPeck = 0;
    else if (!nextPeck) nextPeck = Date.now() + between(...PECK_FIRST);
    const { mood, reaction, travel } = usePet.getState();
    const before = moodBefore;
    moodBefore = mood;
    if ((before === "idle" || before === "hungry") && mood === "sleepy") return react({ kind: "yawn" });
    // Put to bed by the user, it has already been through this.
    if (before !== "asleep" && mood === "asleep" && !useCare.getState().asleep) return react({ kind: "doze" });
    const now = Date.now();
    const scrolling = now - lastScroll < 2000;
    const sulking = useCare.getState().angry;
    if ((mood !== "idle" && mood !== "hungry") || sulking || reaction || travel || scrolling) nextIdle = now + between(6000, 14_000);
    else if (now >= nextIdle) {
      lastIdle = pickIdle(lastIdle, Math.random(), mood === "hungry");
      react({ kind: lastIdle });
    }
  }, 1000);

  lastInput = Date.now();
  nextPeck = 0;
  hearing = false;
  wearing = true;
  lastMusic = lastInput - PUT_AWAY + PUT_AWAY_FIRST;
  nextIdle = lastInput + between(6000, 14_000);
  refresh();

  return () => {
    abort.abort();
    unsubscribe.forEach((stop) => stop());
    clearInterval(ticker);
    clearTimeout(reactionTimer);
    clearTimeout(searchTimer);
    clearTimeout(stallTimer);
    held = false;
    shaken = "calm";
    aftermath = null;
    raging = false;
    searching = false;
    healing = false;
    overeating = false;
    usePet.setState({ reaction: null, travel: null });
  };
}
