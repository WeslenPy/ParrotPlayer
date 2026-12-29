import type { Build, Condition } from "./care";

/**
 * What the parrot does and when. A habit is a combination of clips, one per
 * part of the body, that src/components/pet/pet.css animates. Nothing here
 * touches the page, so the rules can be tested on their own.
 */
import type { Shaken } from "./shake";
import type { Style } from "./styles";

export interface Look {
  body: string;
  head?: string;
  wings?: string;
  eyes?: string;
  beak?: string;
  /** On the ears unless told otherwise; "stowed" is in the pocket. */
  phones?: string;
  /** Objects and symbols, separated by spaces. */
  props?: string;
  /** Length of a beat in ms, for the clips that dance; 500 unless told otherwise. */
  beat?: number;
  /** Without energy: wings, heart and the like move slower and lower. */
  weary?: boolean;
}

/** What it does for as long as the app stays in the same situation. */
export type Mood =
  | "held"
  | "waiting"
  | "searching"
  | "sick"
  | "tired"
  | "dancing"
  | "scanning"
  | "downloading"
  | "asleep"
  | "sleepy"
  | "hungry"
  | "idle";

export type Facing = 1 | -1;

interface Habit extends Look {
  /** How long it lasts. */
  ms: number;
  /** A reaction gives way to another of the same or higher priority. */
  priority: number;
}

/** Habits it picks at random when nothing is going on. */
export const IDLE_HABITS = ["preen", "scratch", "look", "peck", "stretch", "whistle", "hop"] as const;
/** Among those, when it wants food. */
const HUNGRY_HABITS = ["rub", "beg", "beg", "look", "peck"] as const;

/** Too small to interrupt a mood other than resting. */
const AMBIENT = 0;
const NAVIGATION = 1;
const ACTION = 2;
const FAILURE = 3;
const TOUCH = 4;
const MEAL = 5;
const DEATH = 6;

/** Ways of eating: off the floor, held in front of the beak or tossed into it. */
const PECK = { ms: 3000, priority: MEAL, body: "peck", beak: "bite" };
const BITE = { ms: 3000, priority: MEAL, body: "still", head: "bite", beak: "bite", wings: "hold" };
const CATCH = { ms: 2800, priority: MEAL, body: "still", head: "catch", beak: "catch", wings: "hold" };

/** Takes the alarm clock out of the pocket, sets it, puts the mask on and settles down. */
const BEDTIME = { ms: 5000, body: "bed", head: "bed", wings: "bed", beak: "bed", props: "mask alarm" };
/** The clock rings, it jumps up, and mask and clock go back to the pocket. */
const WAKING = { ms: 4800, body: "wake", head: "wake", wings: "wake", eyes: "wake", props: "mask alarm" };

const table = {
  // Alone
  preen: { ms: 2200, priority: AMBIENT, body: "still", head: "preen", eyes: "closed", wings: "spread" },
  scratch: { ms: 1500, priority: AMBIENT, body: "still", head: "tilt", eyes: "closed", wings: "scratch" },
  look: { ms: 2400, priority: AMBIENT, body: "still", head: "look" },
  peck: { ms: 1500, priority: AMBIENT, body: "still", head: "peck" },
  stretch: { ms: 1800, priority: AMBIENT, body: "stretch", wings: "up", eyes: "closed", beak: "open" },
  whistle: { ms: 2200, priority: AMBIENT, body: "sway", beak: "sing", eyes: "closed", props: "notes" },
  hop: { ms: 900, priority: AMBIENT, body: "hop", wings: "flap" },
  rub: { ms: 2400, priority: AMBIENT, body: "still", head: "down", wings: "rub", eyes: "half" },
  beg: { ms: 3200, priority: AMBIENT, body: "still", head: "up", wings: "rub", props: "balloon" },
  yawn: { ms: 1600, priority: AMBIENT, body: "stretch", head: "up", eyes: "closed", beak: "open" },
  wake: { ...WAKING, priority: NAVIGATION },

  // Navigation
  balance: { ms: 900, priority: NAVIGATION, body: "wobble", wings: "flap", eyes: "wide" },
  view: { ms: 900, priority: NAVIGATION, body: "still", head: "tilt" },
  "view-radio": { ms: 1500, priority: NAVIGATION, body: "still", head: "up", wings: "hold", props: "antenna" },
  "view-favorites": { ms: 1200, priority: NAVIGATION, body: "still", eyes: "happy", props: "heart" },
  "view-settings": { ms: 2000, priority: NAVIGATION, body: "still", head: "down", props: "glasses" },
  peek: { ms: 1000, priority: NAVIGATION, body: "lean", eyes: "wide" },
  "theme-light": { ms: 2000, priority: ACTION, body: "still", head: "nod", props: "shades" },
  "theme-dark": { ms: 1500, priority: ACTION, body: "still", head: "look", eyes: "wide" },

  // Music
  "phones-on": { ms: 2600, priority: FAILURE, body: "don", wings: "don", eyes: "follow", phones: "don" },
  "phones-off": { ms: 1800, priority: NAVIGATION, body: "still", wings: "doff", eyes: "doff", phones: "doff" },
  start: { ms: 800, priority: NAVIGATION, body: "hop", wings: "phones", phones: "adjust", eyes: "happy", props: "notes" },
  // The sound stopped in the middle of a track
  cut: { ms: 2400, priority: ACTION, body: "jolt", head: "confused", wings: "knock", eyes: "wide", props: "question" },
  next: { ms: 650, priority: ACTION, body: "spin", wings: "out" },
  previous: { ms: 650, priority: ACTION, body: "spin-back", wings: "out" },
  seek: { ms: 800, priority: ACTION, body: "run", wings: "flap" },
  shuffle: { ms: 1600, priority: ACTION, body: "wobble", eyes: "dizzy", props: "stars" },
  repeat: { ms: 800, priority: ACTION, body: "flip", wings: "out" },
  "repeat-one": { ms: 1200, priority: ACTION, body: "flip-twice", wings: "out" },
  mute: { ms: 1200, priority: ACTION, body: "shrug", head: "down", phones: "neck", wings: "out" },
  unmute: { ms: 800, priority: ACTION, body: "hop", wings: "phones", phones: "adjust", eyes: "happy" },
  failed: { ms: 2400, priority: FAILURE, body: "startle", head: "droop", eyes: "wide", props: "question" },
  // Too heavy to flip, it lands on its back
  tumble: { ms: 2200, priority: ACTION, body: "tumble", wings: "flap", eyes: "wide", beak: "open" },
  finished: { ms: 1600, priority: ACTION, body: "bow", wings: "out", eyes: "happy" },

  // Collection and queue
  favorite: { ms: 1500, priority: ACTION, body: "hop", wings: "flap", eyes: "happy", props: "heart" },
  unfavorite: { ms: 1500, priority: ACTION, body: "sit", head: "droop", eyes: "half", props: "broken" },
  enqueued: { ms: 1100, priority: ACTION, body: "still", head: "gulp", beak: "open", props: "treat" },
  swept: { ms: 1000, priority: ACTION, body: "still", head: "down", wings: "sweep" },
  "playlist-created": { ms: 1800, priority: ACTION, body: "hop", wings: "up", eyes: "happy", props: "disc" },
  "playlist-added": { ms: 1200, priority: ACTION, body: "still", wings: "tuck", eyes: "happy", props: "tucked" },
  "playlist-changed": { ms: 900, priority: ACTION, body: "still", head: "nod" },
  "playlist-deleted": { ms: 1500, priority: ACTION, body: "still", head: "tilt", wings: "wave" },

  // Downloads, library and connection
  downloaded: { ms: 2000, priority: ACTION, body: "hop", wings: "up", eyes: "happy", props: "gift" },
  "download-failed": { ms: 1800, priority: FAILURE, body: "still", head: "tilt", wings: "scratch", props: "dropped" },
  "new-music": { ms: 1500, priority: ACTION, body: "hop", wings: "up", eyes: "happy", props: "sparkles" },
  offline: { ms: 2500, priority: FAILURE, body: "still", head: "up", wings: "hold", props: "antenna question" },
  online: { ms: 1500, priority: FAILURE, body: "hop", wings: "wave", eyes: "happy" },

  // Affection
  pat: { ms: 1300, priority: TOUCH, body: "sit", head: "tilt", eyes: "happy", props: "heart" },
  tickle: { ms: 1500, priority: TOUCH, body: "wiggle", wings: "flap", eyes: "happy", beak: "sing" },
  angry: { ms: 1200, priority: TOUCH, body: "puff", head: "shake", eyes: "angry", props: "steam" },
  startled: { ms: 2000, priority: TOUCH, body: "startle", eyes: "wide", beak: "open", props: "bang" },

  // Holding a grudge, and glad to have company when it is sad
  sulk: { ms: 1500, priority: TOUCH, body: "sit", head: "up", eyes: "angry" },
  // Let go after being shaken
  dizzy: { ms: 2200, priority: TOUCH, body: "wobble", eyes: "dizzy", beak: "open", props: "stars" },
  // Somebody pulled a feather out of its tail; the balloon is not fit for children
  plucked: { ms: 4200, priority: TOUCH, body: "bounce", head: "shake", wings: "flap", eyes: "angry", beak: "open", props: "steam rage swear", beat: 300 },
  furious: { ms: 3000, priority: TOUCH, body: "jump", head: "shake", wings: "flap", eyes: "angry", beak: "open", props: "steam rage", beat: 380 },
  comfort: { ms: 2200, priority: TOUCH, body: "sit", head: "down", eyes: "closed", props: "heart" },

  // On the play button, when it has no seeds: music earns them
  "peck-play": { ms: 3000, priority: NAVIGATION, body: "peck-down" },

  // Out of breath, when it is fat
  pant: { ms: 4000, priority: NAVIGATION, body: "pant", head: "down", eyes: "half", beak: "open", props: "sweat" },

  // Food, in its own screen
  "eat-seeds": { ...PECK, props: "seeds" },
  "eat-pellets": { ...PECK, props: "pellets" },
  "eat-apple": { ...BITE, props: "apple crumbs" },
  "eat-mango": { ...BITE, eyes: "happy", props: "mango heart" },
  "eat-watermelon": { ...BITE, eyes: "happy", props: "watermelon" },
  "eat-pepper": { ...BITE, props: "pepper" },
  "eat-banana": { ...BITE, props: "banana" },
  "eat-papaya": { ...BITE, props: "papaya" },
  "eat-guava": { ...BITE, props: "guava" },
  "eat-carrot": { ...BITE, props: "carrot" },
  "eat-broccoli": { ...BITE, props: "broccoli" },
  "eat-kale": { ...BITE, props: "kale" },
  "eat-corn": { ...BITE, props: "corn" },
  "eat-coconut": { ...BITE, props: "coconut" },
  "eat-cookie": { ...CATCH, props: "cookie" },
  "eat-grape": { ...CATCH, props: "grape" },
  "eat-peanut": { ...CATCH, props: "peanut" },
  "eat-nut": { ...CATCH, props: "nut" },
  spicy: { ms: 5000, priority: ACTION, body: "bounce", head: "bang", wings: "flap-beat", eyes: "wide", beak: "open", props: "flame", beat: 250 },
  refuse: { ms: 1300, priority: TOUCH, body: "still", head: "shake", eyes: "closed", wings: "out" },
  stuffed: { ms: 2400, priority: ACTION, body: "sit", head: "up", wings: "rub", eyes: "half", beak: "open" },
  healed: { ms: 1800, priority: TOUCH, body: "hop", wings: "up", eyes: "happy", props: "sparkles" },

  // Going to bed, first without the headphones
  "goodnight-phones": { ms: 1800, priority: TOUCH, body: "still", wings: "doff", eyes: "doff", phones: "doff", beak: "open" },
  "wake-up": { ...WAKING, priority: TOUCH },
  goodnight: { ...BEDTIME, priority: TOUCH },
  /** The same for a nap, which anything may interrupt. */
  doze: { ...BEDTIME, priority: NAVIGATION },

  // Clothes and name
  admire: { ms: 1600, priority: ACTION, body: "sway", wings: "out", eyes: "happy", props: "sparkles" },
  greet: { ms: 1600, priority: ACTION, body: "hop", wings: "wave", eyes: "happy", props: "heart" },

  // When it is turned off in the settings
  death: { ms: 4400, priority: DEATH, body: "die", wings: "die", eyes: "die", phones: "fall", props: "ghost" },
} satisfies Record<string, Habit>;

export type Reaction = keyof typeof table;
export const REACTIONS: Record<Reaction, Habit> = table;

/** Something that the parrot noticed. */
export interface Moment {
  kind: Reaction;
  /** Side to turn to; "center" is the middle of the window. */
  facing?: Facing | "center";
}

export interface Situation {
  held: boolean;
  /** Put to bed by the user. */
  inBed: boolean;
  /** Asked to play, but no sound comes out yet. */
  waiting: boolean;
  searching: boolean;
  condition: Condition;
  /** Has to rest, whatever plays. */
  exhausted: boolean;
  /** Sound is coming out. */
  hearing: boolean;
  scanning: boolean;
  downloading: boolean;
  /** Since the user last did anything, in ms. */
  quietFor: number;
  /** From 0 to 23. */
  hour: number;
}

const SLEEPY_AFTER = 60_000;
const ASLEEP_AFTER = 120_000;

export function moodOf(s: Situation): Mood {
  if (s.held) return "held";
  // Nothing in the app wakes it, not even music.
  if (s.inBed) return "asleep";
  const sick = s.condition === "sick";
  // Sick, it does not care for music, not even for the one about to start.
  if (s.waiting && !sick) return "waiting";
  if (s.searching) return "searching";
  if (sick) return "sick";
  if (s.exhausted) return "tired";
  if (s.hearing) return "dancing";
  if (s.scanning) return "scanning";
  if (s.downloading) return "downloading";
  // It gets tired sooner at night.
  const quietFor = s.hour >= 22 || s.hour < 6 ? s.quietFor * 2 : s.quietFor;
  if (quietFor >= ASLEEP_AFTER) return "asleep";
  if (quietFor >= SLEEPY_AFTER) return "sleepy";
  return s.condition === "hungry" ? "hungry" : "idle";
}

const DANCES: Look[] = [
  { body: "sway", head: "nod" },
  { body: "step", head: "tilt-beat", wings: "out" },
  { body: "bounce", wings: "pump" },
  { body: "sway", head: "bang", wings: "flap-beat" },
];

/** Each with its moves and its usual tempo; trap counts half of it. */
const STYLES: Record<Style, Look> = {
  funk: { body: "grind", head: "nod", wings: "out", beat: 460 },
  trap: { body: "lean-back", head: "nod", wings: "swag", props: "shades", beat: 800 },
  rap: { body: "groove", head: "nod", wings: "flow", beat: 660 },
  samba: { body: "samba", head: "tilt-beat", wings: "spin-arms", eyes: "happy", beat: 560 },
  forro: { body: "two-step", head: "tilt-beat", wings: "embrace", eyes: "closed", beat: 520 },
  rock: { body: "bounce", head: "bang", wings: "strum", beat: 480 },
  electronic: { body: "jump", head: "nod", wings: "pump", beat: 470 },
  calm: { body: "sway", head: "tilt-beat", eyes: "closed", beat: 850 },
};

/** How it dances to a style when nothing plays. */
export const danceTo = (style: Style): Look => ({
  ...STYLES[style],
  beak: "sing",
  props: [STYLES[style].props, "notes"].filter(Boolean).join(" "),
});

/** Without a known style each track has its own dance, always the same. */
export function danceOf(trackId: string): number {
  let hash = 0;
  for (const char of trackId) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash % DANCES.length;
}

export interface Music {
  trackId: string;
  style: Style | null;
  radio: boolean;
  volume: number;
  muted: boolean;
}

function danceLook({ trackId, style, radio, volume, muted }: Music): Look {
  if (muted || volume === 0) return { body: "sway", phones: "neck" };
  const extras = { beak: "sing", props: radio ? "notes antenna" : "notes" };
  if (volume < 0.2) return { body: "tiptoe", ...extras };
  const loud: Look = { body: "bounce", head: "bang", wings: "flap-beat" };
  const dance = style ? STYLES[style] : volume >= 0.9 ? loud : DANCES[danceOf(trackId)];
  const props = [dance.props, extras.props].filter(Boolean).join(" ");
  return { ...dance, ...extras, props, ...(radio && { wings: "hold" }) };
}

const MOODS: Record<Exclude<Mood, "dancing">, Look> = {
  held: { body: "hang", wings: "flap", eyes: "wide" },
  waiting: { body: "still", head: "listen", wings: "listen", eyes: "search", props: "sweat" },
  searching: { body: "still", eyes: "read", wings: "hold", props: "lens" },
  scanning: { body: "still", head: "peck", wings: "hold", props: "lens" },
  downloading: { body: "step", wings: "carry", props: "box" },
  asleep: { body: "sleep", head: "sleep", eyes: "closed", props: "zzz mask alarm" },
  sleepy: { body: "sit", eyes: "half" },
  sick: { body: "sit", head: "down", eyes: "half", props: "ill" },
  tired: { body: "pant", head: "down", eyes: "half", beak: "open", props: "sweat" },
  hungry: { body: "still" },
  idle: { body: "still" },
};

export const lookOf = (mood: Mood, music: Music): Look =>
  mood === "dancing" ? danceLook(music) : MOODS[mood];

interface Load {
  /** How much slower it dances and walks. */
  drag: number;
  /** Clips that it can not manage and what comes out instead. */
  bodies: Record<string, string>;
  /** Has to rest after going somewhere. */
  winded: boolean;
}

const LOADS: Record<Build, Load> = {
  slim: { drag: 1, bodies: {}, winded: false },
  chubby: { drag: 1.15, bodies: {}, winded: false },
  fat: { drag: 1.35, bodies: { hop: "heave", jump: "bounce" }, winded: true },
  round: {
    drag: 1.7,
    bodies: { hop: "heave", jump: "bounce", step: "sway", samba: "sway", "two-step": "sway" },
    winded: true,
  },
};

export const loadOf = (build: Build): Load => LOADS[build];

const BEAT = 500;

/** How much slower it gets when out of breath. */
const WEARY_DRAG = 1.2;

/** What comes out when it has all that weight to move. `paced` looks slow down. */
export function weigh(look: Look, build: Build, paced: boolean, weary = false): Look {
  const { bodies } = LOADS[build];
  const drag = LOADS[build].drag * (paced && weary ? WEARY_DRAG : 1);
  if (drag === 1) return look;
  return {
    ...look,
    body: bodies[look.body] ?? look.body,
    ...(paced && { beat: Math.round((look.beat ?? BEAT) * drag) }),
  };
}

/** The reaction that it manages instead of the one it wanted. */
export const attempt = (kind: Reaction, build: Build, weary = false): Reaction =>
  (kind === "repeat" || kind === "repeat-one") && (weary || LOADS[build].winded) ? "tumble" : kind;

/** What is left of each clip of the body without energy. The others only slow down. */
const WEARY_BODIES: Record<string, string> = {
  still: "pant",
  hop: "strain",
  bounce: "sway",
  jump: "strain",
  wiggle: "sway",
  run: "walk",
};
/** Telling a story of their own, these are about being tired already or are not up to it. */
const UNTIRING = ["bed", "wake", "die", "pant", "peck-down"];
const WEARY_PACE = 1.4;
const WEARY_BEAT = 800;

/** The same look on a parrot out of energy. */
export function wearied<T extends Look>(look: T): T {
  if (UNTIRING.includes(look.body)) return look;
  const props = look.props?.includes("sweat") ? look.props : [look.props, "sweat"].filter(Boolean).join(" ");
  const tired = { ...look, props, weary: true };
  // Taking the headphones on and off, every part follows the same clip.
  if (look.phones === "don" || look.phones === "doff") return tired;
  if (!look.eyes || look.eyes === "happy") tired.eyes = "half";
  // The food falls where the beak of the usual pose is.
  if (look.beak === "bite" || look.beak === "catch") return tired;
  return {
    ...tired,
    body: WEARY_BODIES[look.body] ?? look.body,
    head: look.head ?? "down",
    beak: look.beak ?? "open",
    beat: Math.max(WEARY_BEAT, look.beat ?? 0),
  };
}

/** The same look on a parrot that is angry: nothing makes it smile. */
export function crossly<T extends Look>(look: T): T {
  if (UNTIRING.includes(look.body)) return look;
  const props = look.props?.split(" ").filter((prop) => prop !== "heart").join(" ") || undefined;
  return { ...look, props, eyes: !look.eyes || look.eyes === "happy" ? "angry" : look.eyes };
}

/** Red and steaming, whatever it is doing. */
export function enraged<T extends Look>(look: T): T {
  if (look.body !== "pant" && UNTIRING.includes(look.body)) return look;
  const props = new Set([...(look.props?.split(" ") ?? []), "steam", "rage"]);
  return { ...look, props: [...props].join(" ") };
}

/** Held by the user; it does not take shaking well. */
export const HELD: Record<Shaken, Look> = {
  calm: MOODS.held,
  dizzy: { body: "hang", wings: "flap", eyes: "dizzy", beak: "open", props: "stars" },
  furious: { body: "hang", head: "shake", wings: "flap", eyes: "angry", beak: "open", props: "steam rage" },
};

/** Points of joy that each reaction gives or takes; meals and music have their own (care.ts). */
export const JOY: Partial<Record<Reaction, number>> = {
  pat: 3,
  comfort: 5,
  tickle: 4,
  favorite: 2,
  admire: 5,
  greet: 3,
  angry: -15,
  plucked: -20,
  dizzy: -5,
  sulk: -2,
  startled: -2,
};

/** How it reacts now and for how long. */
export function perform(kind: Reaction, weary: boolean, cross = false): Habit {
  const habit = cross ? crossly(REACTIONS[kind]) : REACTIONS[kind];
  if (!weary) return habit;
  const tired = wearied(habit);
  // Meals keep their time: crumbs do not follow the length of the clip.
  const paced = tired.weary && !isMeal(kind);
  return paced ? { ...tired, ms: Math.round(habit.ms * WEARY_PACE) } : tired;
}

/** Keeps the headphones in the pocket while it is not using them. */
export function stow(look: Look): Look {
  if (look.phones === "doff") return look;
  return { ...look, phones: look.phones === "fall" ? "fall-stowed" : "stowed" };
}

/** With nothing going on, it does as it likes. */
export const isResting = (mood: Mood) => mood === "idle" || mood === "hungry" || mood === "sleepy";

/** Without seeds it only asks for music when nothing else is going on. */
export const mayAskForMusic = (mood: Mood) => isResting(mood) || mood === "sick";

/** All that it has the strength for when it is sick. */
const WHEN_SICK: readonly Reaction[] = ["phones-off", "pat", "refuse", "healed", "peck-play", "dizzy", "furious", "plucked", "death"];
export const isMeal = (reaction: Reaction | null) => reaction?.startsWith("eat-") ?? false;

/** The rest goes unnoticed while it is in bed. */
const IN_BED: readonly Reaction[] = ["goodnight-phones", "goodnight", "death"];
export const noticesInBed = (reaction: Reaction) => IN_BED.includes(reaction);

/** The same reaction is not repeated sooner than this. */
const COOLDOWN = 1500;

export interface Past {
  kind: Reaction;
  at: number;
}

/** Whether a reaction may start, given the running one and the last one. */
export function accepts(
  next: Reaction,
  now: number,
  mood: Mood,
  running: Reaction | null,
  last: Past | null,
): boolean {
  if (mood === "held") return false;
  const { priority } = REACTIONS[next];
  if (priority === AMBIENT && !isResting(mood)) return false;
  if (mood === "sick" && !isMeal(next) && !WHEN_SICK.includes(next)) return false;
  if (last?.kind === next && now - last.at < COOLDOWN) return false;
  return !running || priority >= REACTIONS[running].priority;
}

/** Picks an idle habit other than the previous one. `random` is in [0, 1). */
export function pickIdle(previous: Reaction | null, random: number, hungry = false): Reaction {
  const habits: readonly Reaction[] = hungry ? HUNGRY_HABITS : IDLE_HABITS;
  const options = habits.filter((habit) => habit !== previous);
  return options[Math.floor(random * options.length)];
}
