import { useMemo } from "react";
import { create } from "zustand";
import { WEARY_FROM, bellyOf, buildOf, cheered, conditionOf, earn, exert, feed, joyAt, satietyAt, weightAt } from "@/pet/care";
import type { Build, Care, Condition, Energy, Food } from "@/pet/care";
import { PLAIN, SLOTS, buy, wear } from "@/pet/wardrobe";
import type { Closet, Outfit, Slot } from "@/pet/wardrobe";
import { usePreferences } from "./preferences";

export const DEFAULT_NAME = "Papagaio";
export const MAX_NAME = 20;
/** Hunger is worked out this often. */
const STEP = 60_000;
/** A longer silence means that the app was asleep, not in use. */
const ASLEEP = 5 * STEP;

export type SavedCare = Care & Closet & { name: string };

interface CareState extends SavedCare, Energy {
  /** Holds a grudge against the user for a while. Not saved. */
  angry: boolean;
  /** Tried on in its own screen, without having been bought. Not saved. */
  trial: { slot: Slot; id: string } | null;
}

export const useCare = create<CareState>(() => ({
  name: DEFAULT_NAME,
  satiety: 80,
  weight: 0,
  joy: 70,
  angry: false,
  asleep: false,
  at: usePreferences.getState().pet ? Date.now() : null,
  seeds: 20,
  heard: 0,
  fatigue: 0,
  exhausted: false,
  owned: [],
  outfit: PLAIN,
  trial: null,
}));

/** Works out the hunger and the weight of the time that went by. */
export function age(now = Date.now(), open?: boolean) {
  const care = useCare.getState();
  if (care.at === null || (open === undefined && Math.abs(now - care.at) < STEP)) return;
  const running = open ?? now - care.at < ASLEEP;
  useCare.setState({
    satiety: satietyAt(care, now, running),
    joy: joyAt(care, now, running),
    weight: weightAt(care, now),
    at: now,
  });
}

export const condition = (): Condition => conditionOf(useCare.getState().satiety);
export const build = (): Build => buildOf(useCare.getState().weight);
/** From 0 to 1. */
export const burden = () => useCare.getState().weight / 100;
/** Out of breath, or resting until it recovers. */
export function isWeary(): boolean {
  const { fatigue, exhausted } = useCare.getState();
  return exhausted || fatigue >= WEARY_FROM;
}
export const useCondition = () => useCare((s) => conditionOf(s.satiety));
export const useBelly = () => useCare(bellyOf);

export const cheer = (points: number) => useCare.setState((s) => ({ joy: cheered(s.joy, points) }));

/** It calms down only after being left alone for this long. */
const GRUDGE = 12_000;
let grudge: ReturnType<typeof setTimeout> | undefined;
let grudgeEnds = 0;

/** Makes it angry, or keeps it so for longer. */
export function enrage(ms = GRUDGE) {
  clearTimeout(grudge);
  // A small offence does not make up for a big one.
  grudgeEnds = Math.max(grudgeEnds, Date.now() + ms);
  grudge = setTimeout(calmDown, grudgeEnds - Date.now());
  if (!useCare.getState().angry) useCare.setState({ angry: true });
}

export function calmDown() {
  clearTimeout(grudge);
  grudgeEnds = 0;
  if (useCare.getState().angry) useCare.setState({ angry: false });
}

/** Puts it to bed or gets it up. */
export function setAsleep(asleep: boolean) {
  // The time until now went by at the other pace.
  age(Date.now(), true);
  useCare.setState({ asleep });
}

/** Works or rests for a while; see `exert`. */
export function spend(ms: number, effort: number) {
  const care = useCare.getState();
  const { fatigue, exhausted } = exert(care, care.weight, ms, effort);
  if (fatigue !== care.fatigue || exhausted !== care.exhausted) useCare.setState({ fatigue, exhausted });
}

export const listen = (ms: number) => ms > 0 && useCare.setState((s) => earn(s, ms));
export const eat = (food: Food) => useCare.setState((s) => feed(s, food));
export const tryOn = (trial: CareState["trial"]) => useCare.setState({ trial });
export const putOn = (slot: Slot, id: string) =>
  useCare.setState((s) => ({ ...wear(s, slot, id), trial: null }));

/** Returns whether it was bought. */
export function purchase(slot: Slot, id: string): boolean {
  const before = useCare.getState();
  const after = buy(before, slot, id);
  if (after === before) return false;
  useCare.setState({ ...after, trial: null });
  return true;
}

export const rename = (name: string) =>
  useCare.setState({ name: name.trim().slice(0, MAX_NAME) || DEFAULT_NAME });

/** What it is wearing, with what is being tried on. */
export function useOutfit(): Outfit {
  const outfit = useCare((s) => s.outfit);
  const trial = useCare((s) => s.trial);
  return useMemo(() => (trial ? { ...outfit, [trial.slot]: trial.id } : outfit), [outfit, trial]);
}

// Turned off it does not get hungry.
usePreferences.subscribe((now, before) => {
  if (now.pet === before.pet) return;
  if (!now.pet) age(Date.now(), true);
  useCare.setState({ at: now.pet ? Date.now() : null, asleep: false });
});

export function savedCare(): SavedCare {
  const { name, satiety, weight, joy, asleep, at, seeds, heard, owned, outfit } = useCare.getState();
  return { name, satiety, weight, joy, asleep, at, seeds, heard, owned, outfit };
}

const amount = (value: unknown, max: number, otherwise: number) =>
  typeof value === "number" && value >= 0 ? Math.min(value, max) : otherwise;

/** Brings back the previous session and the hunger since then. */
export function restoreCare(saved: Partial<SavedCare>) {
  const initial = useCare.getState();
  const outfit = { ...PLAIN };
  for (const slot of SLOTS) {
    const id = saved.outfit?.[slot];
    if (typeof id === "string") outfit[slot] = id;
  }
  useCare.setState({
    name: typeof saved.name === "string" && saved.name ? saved.name : DEFAULT_NAME,
    satiety: amount(saved.satiety, 100, initial.satiety),
    // Missing in files from before it could get fat.
    weight: amount(saved.weight, 100, 0),
    joy: amount(saved.joy, 100, initial.joy),
    asleep: saved.asleep === true && usePreferences.getState().pet,
    seeds: Math.floor(amount(saved.seeds, Number.MAX_SAFE_INTEGER, initial.seeds)),
    heard: amount(saved.heard, STEP, 0),
    owned: Array.isArray(saved.owned) ? saved.owned : [],
    outfit,
    // Saved as null while turned off: that time does not count.
    at: usePreferences.getState().pet ? (saved.at ?? Date.now()) : null,
  });
  age(Date.now(), false);
}

/** Whether a change is worth writing to the disk. */
export const careChanged = (now: SavedCare, before: SavedCare) =>
  now.seeds !== before.seeds ||
  now.name !== before.name ||
  now.owned !== before.owned ||
  now.outfit !== before.outfit ||
  now.asleep !== before.asleep ||
  (now.at === null) !== (before.at === null) ||
  Math.ceil(now.joy) !== Math.ceil(before.joy) ||
  Math.ceil(now.weight) !== Math.ceil(before.weight) ||
  Math.ceil(now.satiety) !== Math.ceil(before.satiety);
