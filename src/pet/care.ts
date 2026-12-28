/**
 * Hunger, weight and seeds. Food beyond its fill makes the parrot fat; time and
 * dancing make it slim again. Listening to music earns seeds, seeds buy food and clothes
 * (src/pet/wardrobe.ts). Nothing here touches the page or the clock.
 */

const HOUR = 3_600_000;
const MINUTE = 60_000;

/** Points of satiety lost per hour. */
const OPEN_RATE = 4;
const CLOSED_RATE = 2;
const ASLEEP_RATE = 1;
/** Hunger stops here asleep or with the app closed: nobody comes back to a sick parrot. */
const CLOSED_FLOOR = 15;
const HUNGRY_BELOW = 40;
/** From here on its belly shows that it has had enough. */
const FULL_FROM = 85;
/** The belly starts to swell here. */
const SWELLS_FROM = 75;
/** How much a full stomach swells the belly, next to 1 for the fattest parrot. */
const SWELLING = 0.25;
/** Points of weight lost per hour, and per minute of music on top of it. */
const LOSS_RATE = 1;
const DANCE_LOSS = 0.2;
const MAX_WEIGHT = 100;

export interface Care {
  /** From 0 to 100, as of `at`. */
  satiety: number;
  /** Overweight, from 0 to 100, as of `at`. */
  weight: number;
  /** Happiness, from 0 to 100, as of `at`. */
  joy: number;
  /** Put to bed; it stays there until somebody wakes it. */
  asleep: boolean;
  /** When these were last worked out. Null while the parrot is turned off. */
  at: number | null;
  seeds: number;
  /** Music heard since the last seed, in ms. */
  heard: number;
}

export type Condition = "fed" | "hungry" | "sick";

/** Of 100 g, in grams except for the energy. Usual values of the raw food. */
export interface Nutrition {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber: number;
}

/** What parrots eat. The nut is a Brazil nut and the cookie is made of seeds. */
export const FOODS = [
  { id: "apple", name: "Maçã", group: "fruit", price: 6, satiety: 30, nutrition: { kcal: 52, protein: 0.3, fat: 0.2, carbs: 13.8, fiber: 2.4 } },
  { id: "banana", name: "Banana", group: "fruit", price: 7, satiety: 35, nutrition: { kcal: 89, protein: 1.1, fat: 0.3, carbs: 22.8, fiber: 2.6 } },
  { id: "mango", name: "Manga", group: "fruit", price: 10, satiety: 50, nutrition: { kcal: 60, protein: 0.8, fat: 0.4, carbs: 15, fiber: 1.6 } },
  { id: "papaya", name: "Mamão", group: "fruit", price: 8, satiety: 40, nutrition: { kcal: 43, protein: 0.5, fat: 0.3, carbs: 10.8, fiber: 1.7 } },
  { id: "grape", name: "Uva", group: "fruit", price: 5, satiety: 20, nutrition: { kcal: 69, protein: 0.7, fat: 0.2, carbs: 18.1, fiber: 0.9 } },
  { id: "watermelon", name: "Melancia", group: "fruit", price: 6, satiety: 25, nutrition: { kcal: 30, protein: 0.6, fat: 0.2, carbs: 7.6, fiber: 0.4 } },
  { id: "guava", name: "Goiaba", group: "fruit", price: 7, satiety: 35, nutrition: { kcal: 68, protein: 2.6, fat: 1, carbs: 14.3, fiber: 5.4 } },
  { id: "carrot", name: "Cenoura", group: "vegetable", price: 4, satiety: 20, nutrition: { kcal: 41, protein: 0.9, fat: 0.2, carbs: 9.6, fiber: 2.8 } },
  { id: "broccoli", name: "Brócolis", group: "vegetable", price: 5, satiety: 22, nutrition: { kcal: 34, protein: 2.8, fat: 0.4, carbs: 6.6, fiber: 2.6 } },
  { id: "kale", name: "Couve", group: "vegetable", price: 3, satiety: 15, nutrition: { kcal: 35, protein: 2.9, fat: 1.5, carbs: 4.4, fiber: 4.1 } },
  { id: "corn", name: "Milho", group: "vegetable", price: 6, satiety: 30, nutrition: { kcal: 86, protein: 3.3, fat: 1.4, carbs: 18.7, fiber: 2 } },
  { id: "pepper", name: "Pimenta", group: "vegetable", price: 12, satiety: 35, nutrition: { kcal: 40, protein: 1.9, fat: 0.4, carbs: 8.8, fiber: 1.5 } },
  { id: "pellets", name: "Ração", group: "grain", price: 9, satiety: 50, nutrition: { kcal: 340, protein: 15, fat: 6, carbs: 60, fiber: 5 } },
  { id: "seeds", name: "Girassol", group: "grain", price: 3, satiety: 15, nutrition: { kcal: 584, protein: 20.8, fat: 51.5, carbs: 20, fiber: 8.6 } },
  { id: "peanut", name: "Amendoim", group: "grain", price: 5, satiety: 25, nutrition: { kcal: 567, protein: 25.8, fat: 49.2, carbs: 16.1, fiber: 8.5 } },
  { id: "nut", name: "Castanha", group: "grain", price: 8, satiety: 35, nutrition: { kcal: 659, protein: 14.3, fat: 67.1, carbs: 11.7, fiber: 7.5 } },
  { id: "coconut", name: "Coco", group: "grain", price: 9, satiety: 35, nutrition: { kcal: 354, protein: 3.3, fat: 33.5, carbs: 15.2, fiber: 9 } },
  { id: "cookie", name: "Biscoito", group: "grain", price: 8, satiety: 25, nutrition: { kcal: 450, protein: 6, fat: 18, carbs: 68, fiber: 3 } },
] as const;

export type Food = (typeof FOODS)[number];
export type FoodId = Food["id"];

/** Cheap enough for anyone who has listened to a few minutes of music. */
export const CHEAPEST = Math.min(...FOODS.map((food) => food.price));

/** Can not buy even the cheapest food. */
export const isBroke = ({ seeds }: Pick<Care, "seeds">) => seeds < CHEAPEST;

export type Richness = "light" | "medium" | "rich";

/** Seeds and nuts are mostly fat; greens and watery fruit, mostly water. */
export const richnessOf = ({ nutrition }: Food): Richness =>
  nutrition.fat >= 10 ? "rich" : nutrition.kcal <= 50 ? "light" : "medium";

/**
 * Points of weight for each point of satiety: `excess` for those that did not
 * fit and `always` for all of them, even on an empty stomach.
 */
const FATTENING: Record<Richness, { excess: number; always: number }> = {
  light: { excess: 0.2, always: 0 },
  medium: { excess: 0.5, always: 0 },
  rich: { excess: 1, always: 0.15 },
};

/** What the interface says about its stomach. */
export type Appetite = Condition | "full";
export type Build = "slim" | "chubby" | "fat" | "round";

export const conditionOf = (satiety: number): Condition =>
  satiety <= 0 ? "sick" : satiety < HUNGRY_BELOW ? "hungry" : "fed";

export function appetiteOf(satiety: number): Appetite {
  return satiety >= FULL_FROM ? "full" : conditionOf(satiety);
}

/** Weight from which it has each build. */
export const BUILD_FROM = { chubby: 15, fat: 45, round: 75 };

export function buildOf(weight: number): Build {
  if (weight >= BUILD_FROM.round) return "round";
  if (weight >= BUILD_FROM.fat) return "fat";
  return weight >= BUILD_FROM.chubby ? "chubby" : "slim";
}

/** How big its belly looks, from 0 to 1: fat stays, a full stomach goes down. */
export function bellyOf({ satiety, weight }: Pick<Care, "satiety" | "weight">): number {
  const swollen = Math.max(0, satiety - SWELLS_FROM) / (100 - SWELLS_FROM);
  // In steps, so that it is not drawn again for every bit of music.
  return Math.round(Math.min(1, weight / MAX_WEIGHT + swollen * SWELLING) * 50) / 50;
}

export function weightAt({ weight, at }: Care, now: number): number {
  const hours = at === null ? 0 : Math.max(0, now - at) / HOUR;
  return Math.max(0, weight - hours * LOSS_RATE);
}

/** Points of joy lost per hour while something is wrong. */
const JOY_LOSS: Record<Condition, number> = { fed: 0, hungry: 4, sick: 8 };
/** Otherwise it goes back to this by itself, at so many points per hour. */
const JOY_REST = 50;
const JOY_DRIFT = 2;
/** With the app closed sadness stops here. */
const JOY_FLOOR = 25;
/** For each meal, with some more if it was hungry, and for each minute of music. */
const MEAL_JOY = 6;
const RELIEF_JOY = 6;
const DANCE_JOY = 0.5;

export type Spirit = "sad" | "calm" | "happy" | "radiant";
export function spiritOf(joy: number): Spirit {
  if (joy < 30) return "sad";
  if (joy < 60) return "calm";
  return joy < 85 ? "happy" : "radiant";
}

export const cheered = (joy: number, points: number) => Math.min(100, Math.max(0, joy + points));

/** `open` tells whether the app was running since the last time. */
export function joyAt({ joy, satiety, asleep, at }: Care, now: number, open: boolean): number {
  const hours = at === null || asleep ? 0 : Math.max(0, now - at) / HOUR;
  const loss = JOY_LOSS[conditionOf(satiety)];
  if (loss) return Math.max(open ? 0 : Math.min(joy, JOY_FLOOR), joy - hours * loss);
  const drift = hours * JOY_DRIFT;
  return joy > JOY_REST ? Math.max(JOY_REST, joy - drift) : Math.min(JOY_REST, joy + drift);
}

/** Not saved: it comes back rested. */
export interface Energy {
  /** From 0, rested, to 100. */
  fatigue: number;
  /** Got to 100 and does nothing but rest until it recovers. */
  exhausted: boolean;
}

/** Dancing without a pause from rested to exhausted: 15 minutes slim, 20 seconds at the heaviest. */
const STAMINA = 15 * MINUTE;
const STAMINA_FACTOR = 45;
/** From exhausted to rested when slim; the heaviest takes twice as long. */
const RECOVERY = MINUTE;
const RECOVERED_BELOW = 30;
/** From here on it is out of breath and slows down. */
export const WEARY_FROM = 60;

export const staminaOf = (weight: number) => STAMINA / STAMINA_FACTOR ** (weight / MAX_WEIGHT);

/** `effort` is 1 for a dance, more for harder work and negative to rest. */
export function exert({ fatigue, exhausted }: Energy, weight: number, ms: number, effort: number): Energy {
  const pace = effort > 0 ? staminaOf(weight) : RECOVERY * (1 + weight / MAX_WEIGHT);
  const next = Math.min(100, Math.max(0, fatigue + (Math.max(0, ms) / pace) * effort * 100));
  return { fatigue: next, exhausted: next >= 100 || (exhausted && next >= RECOVERED_BELOW) };
}

/** `open` tells whether the app was running since the last time. */
export function satietyAt({ satiety, at, asleep }: Care, now: number, open: boolean): number {
  // The clock of the system may have been set back.
  const hours = at === null ? 0 : Math.max(0, now - at) / HOUR;
  if (open && !asleep) return Math.max(0, satiety - hours * OPEN_RATE);
  return Math.max(Math.min(satiety, CLOSED_FLOOR), satiety - hours * (asleep ? ASLEEP_RATE : CLOSED_RATE));
}

/**
 * Music heard between two readings of the clock of the track, in ms. It is
 * never more than the time that went by, so skipping ahead earns nothing.
 */
export const heardTime = (advanceSeconds: number, elapsed: number) =>
  Math.max(0, Math.min(advanceSeconds * 1000, elapsed));

/** One seed for each minute, and some weight danced off. */
export function earn<T extends Care>(care: T, ms: number): T {
  const heard = care.heard + ms;
  return {
    ...care,
    seeds: care.seeds + Math.floor(heard / MINUTE),
    heard: heard % MINUTE,
    weight: care.asleep ? care.weight : Math.max(0, care.weight - (ms / MINUTE) * DANCE_LOSS),
    // Sick or in bed it does not dance.
    joy: care.asleep || care.satiety <= 0 ? care.joy : cheered(care.joy, (ms / MINUTE) * DANCE_JOY),
  };
}

/** Points of satiety that would not fit. */
export const excessOf = ({ satiety }: Pick<Care, "satiety">, food: Food) =>
  Math.max(0, satiety + food.satiety - 100);

/** Weight that it would put on by eating this now. */
export function gainOf(care: Pick<Care, "satiety">, food: Food): number {
  const { excess, always } = FATTENING[richnessOf(food)];
  return excessOf(care, food) * excess + food.satiety * always;
}

/** Why it can not eat this now, if so. It only says no when it can grow no more. */
export function refusal(care: Care, food: Food): "full" | "poor" | null {
  if (care.weight >= MAX_WEIGHT && excessOf(care, food) > 0) return "full";
  return care.seeds < food.price ? "poor" : null;
}

export function feed<T extends Care>(care: T, food: Food): T {
  if (refusal(care, food)) return care;
  return {
    ...care,
    seeds: care.seeds - food.price,
    satiety: Math.min(100, care.satiety + food.satiety),
    weight: Math.min(MAX_WEIGHT, care.weight + gainOf(care, food)),
    joy: cheered(care.joy, MEAL_JOY + (conditionOf(care.satiety) === "fed" ? 0 : RELIEF_JOY)),
  };
}
