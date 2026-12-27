/**
 * What the parrot does and when. A habit is a combination of clips, one per
 * part of the body, that src/components/pet/pet.css animates. Nothing here
 * touches the page, so the rules can be tested on their own.
 */

export interface Look {
  body: string;
  head?: string;
  wings?: string;
  eyes?: string;
  beak?: string;
  phones?: string;
  /** Objects and symbols, separated by spaces. */
  props?: string;
}

/** What it does for as long as the app stays in the same situation. */
export type Mood =
  | "held"
  | "waiting"
  | "searching"
  | "dancing"
  | "scanning"
  | "downloading"
  | "asleep"
  | "sleepy"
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

/** Too small to interrupt a mood other than resting. */
const AMBIENT = 0;
const NAVIGATION = 1;
const ACTION = 2;
const FAILURE = 3;
const TOUCH = 4;

const table = {
  // Alone
  preen: { ms: 2200, priority: AMBIENT, body: "still", head: "preen", eyes: "closed", wings: "spread" },
  scratch: { ms: 1500, priority: AMBIENT, body: "still", head: "tilt", eyes: "closed", wings: "scratch" },
  look: { ms: 2400, priority: AMBIENT, body: "still", head: "look" },
  peck: { ms: 1500, priority: AMBIENT, body: "still", head: "peck" },
  stretch: { ms: 1800, priority: AMBIENT, body: "stretch", wings: "up", eyes: "closed", beak: "open" },
  whistle: { ms: 2200, priority: AMBIENT, body: "sway", beak: "sing", eyes: "closed", props: "notes" },
  hop: { ms: 900, priority: AMBIENT, body: "hop", wings: "flap" },
  yawn: { ms: 1600, priority: AMBIENT, body: "stretch", head: "up", eyes: "closed", beak: "open" },
  "scroll-down": { ms: 700, priority: AMBIENT, body: "still", head: "down" },
  "scroll-up": { ms: 700, priority: AMBIENT, body: "still", head: "up" },
  wake: { ms: 1500, priority: NAVIGATION, body: "stretch", wings: "up", eyes: "wide" },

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
  start: { ms: 800, priority: NAVIGATION, body: "hop", wings: "phones", phones: "adjust", eyes: "happy", props: "notes" },
  pause: { ms: 1000, priority: ACTION, body: "sit", head: "tilt", eyes: "wide" },
  next: { ms: 650, priority: ACTION, body: "spin", wings: "out" },
  previous: { ms: 650, priority: ACTION, body: "spin-back", wings: "out" },
  seek: { ms: 800, priority: ACTION, body: "run", wings: "flap" },
  shuffle: { ms: 1600, priority: ACTION, body: "wobble", eyes: "dizzy", props: "stars" },
  repeat: { ms: 800, priority: ACTION, body: "flip", wings: "out" },
  "repeat-one": { ms: 1200, priority: ACTION, body: "flip-twice", wings: "out" },
  mute: { ms: 1200, priority: ACTION, body: "shrug", head: "down", phones: "off", wings: "out" },
  unmute: { ms: 800, priority: ACTION, body: "hop", wings: "phones", phones: "adjust", eyes: "happy" },
  failed: { ms: 2400, priority: FAILURE, body: "startle", head: "droop", eyes: "wide", props: "bang" },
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
  loading: boolean;
  searching: boolean;
  playing: boolean;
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
  if (s.loading) return "waiting";
  if (s.searching) return "searching";
  if (s.playing) return "dancing";
  if (s.scanning) return "scanning";
  if (s.downloading) return "downloading";
  // It gets tired sooner at night.
  const quietFor = s.hour >= 22 || s.hour < 6 ? s.quietFor * 2 : s.quietFor;
  if (quietFor >= ASLEEP_AFTER) return "asleep";
  if (quietFor >= SLEEPY_AFTER) return "sleepy";
  return "idle";
}

const DANCES: Look[] = [
  { body: "sway", head: "nod" },
  { body: "step", head: "tilt-beat", wings: "out" },
  { body: "bounce", wings: "pump" },
  { body: "sway", head: "bang", wings: "flap-beat" },
];

/** Each track has its own dance, always the same. */
export function danceOf(trackId: string): number {
  let hash = 0;
  for (const char of trackId) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash % DANCES.length;
}

export interface Music {
  trackId: string;
  radio: boolean;
  volume: number;
  muted: boolean;
}

function danceLook({ trackId, radio, volume, muted }: Music): Look {
  if (muted || volume === 0) return { body: "sway", phones: "off" };
  const extras = { beak: "sing", props: radio ? "notes antenna" : "notes" };
  if (volume < 0.2) return { body: "tiptoe", ...extras };
  const dance = volume >= 0.9 ? { body: "bounce", head: "bang", wings: "flap-beat" } : DANCES[danceOf(trackId)];
  return { ...dance, ...extras, ...(radio && { wings: "hold" }) };
}

const MOODS: Record<Exclude<Mood, "dancing">, Look> = {
  held: { body: "hang", wings: "flap", eyes: "wide" },
  waiting: { body: "tap", head: "look", props: "sweat" },
  searching: { body: "still", eyes: "read", wings: "hold", props: "lens" },
  scanning: { body: "still", head: "peck", wings: "hold", props: "lens" },
  downloading: { body: "step", wings: "carry", props: "box" },
  asleep: { body: "sleep", head: "sleep", eyes: "closed", props: "zzz" },
  sleepy: { body: "sit", eyes: "half" },
  idle: { body: "still" },
};

export const lookOf = (mood: Mood, music: Music): Look =>
  mood === "dancing" ? danceLook(music) : MOODS[mood];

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
  if (priority === AMBIENT && mood !== "idle" && mood !== "sleepy") return false;
  if (last?.kind === next && now - last.at < COOLDOWN) return false;
  return !running || priority >= REACTIONS[running].priority;
}

/** Picks an idle habit other than the previous one. `random` is in [0, 1). */
export function pickIdle(previous: Reaction | null, random: number): Reaction {
  const options = IDLE_HABITS.filter((habit) => habit !== previous);
  return options[Math.floor(random * options.length)];
}
