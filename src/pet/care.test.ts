import { describe, expect, it } from "vitest";
import { FOODS, appetiteOf, bellyOf, buildOf, conditionOf, earn, exert, feed, gainOf, heardTime, isBroke, joyAt, refusal, richnessOf, satietyAt, spiritOf, staminaOf, weightAt } from "./care";
import type { Care } from "./care";

const HOUR = 3_600_000;
const care: Care = { satiety: 80, weight: 0, joy: 70, asleep: false, at: 0, seeds: 20, heard: 0 };
const food = (id: string) => FOODS.find((f) => f.id === id)!;

describe("satietyAt", () => {
  it("falls faster with the app open", () => {
    expect(satietyAt(care, 5 * HOUR, true)).toBe(60);
    expect(satietyAt(care, 5 * HOUR, false)).toBe(70);
  });

  it("reaches zero open but stops before that closed", () => {
    expect(satietyAt(care, 500 * HOUR, true)).toBe(0);
    expect(satietyAt(care, 500 * HOUR, false)).toBe(15);
  });

  it("does not feed a hungry parrot by closing the app", () => {
    expect(satietyAt({ ...care, satiety: 6 }, HOUR, false)).toBe(6);
    expect(satietyAt({ ...care, satiety: 0 }, HOUR, false)).toBe(0);
  });

  it("falls slowest asleep, and never makes it sick", () => {
    const asleep = { ...care, asleep: true };
    expect(satietyAt(asleep, 5 * HOUR, true)).toBe(75);
    expect(satietyAt(asleep, 5 * HOUR, false)).toBe(75);
    expect(satietyAt(asleep, 500 * HOUR, true)).toBe(15);
  });

  it("ignores a clock set back and the time turned off", () => {
    expect(satietyAt({ ...care, at: 9 * HOUR }, 0, true)).toBe(80);
    expect(satietyAt({ ...care, at: null }, 500 * HOUR, true)).toBe(80);
  });
});

it("tells the condition from the satiety", () => {
  expect([100, 40, 39.9, 0.1, 0].map(conditionOf)).toEqual(["fed", "fed", "hungry", "hungry", "sick"]);
});

describe("seeds", () => {
  it("are too few when they buy no food at all", () => {
    expect([0, 2, 3].map((seeds) => isBroke({ seeds }))).toEqual([true, true, false]);
  });

  it("come one for each minute, keeping the rest", () => {
    const later = earn(earn(care, 59_000), 62_000);
    expect(later.seeds).toBe(22);
    expect(later.heard).toBe(1000);
  });

  it("do not count jumps in the track", () => {
    expect(heardTime(120, 500)).toBe(500);
    expect(heardTime(-30, 500)).toBe(0);
    expect(heardTime(0.5, 9000)).toBe(500);
    // In the background, with the page asleep, both are long.
    expect(heardTime(180, 180_000)).toBe(180_000);
    expect(heardTime(1, -5000)).toBe(0);
  });
});

describe("feed", () => {
  it("charges and satisfies", () => {
    expect(feed(care, food("seeds"))).toMatchObject({ seeds: 17, satiety: 95 });
    expect(feed(care, food("mango")).satiety).toBe(100);
  });

  it("cures with any food", () => {
    for (const f of FOODS) {
      expect(conditionOf(feed({ ...care, satiety: 0 }, f).satiety)).not.toBe("sick");
    }
  });

  it("charges nothing when it can grow no more or short of seeds", () => {
    const full = { ...care, satiety: 96, weight: 100 };
    expect(refusal(full, food("apple"))).toBe("full");
    expect(feed(full, food("apple"))).toBe(full);
    // The fattest parrot still gets hungry.
    expect(refusal({ ...full, satiety: 30 }, food("apple"))).toBeNull();
    const poor = { ...care, seeds: 5 };
    expect(refusal(poor, food("apple"))).toBe("poor");
    expect(feed(poor, food("apple"))).toBe(poor);
  });
});

describe("weight", () => {
  it("comes from food beyond its fill", () => {
    expect(feed({ ...care, satiety: 50 }, food("mango")).weight).toBe(0);
    expect(gainOf(care, food("mango"))).toBe(15);
    expect(feed(care, food("mango"))).toMatchObject({ satiety: 100, weight: 15 });
    expect(feed({ ...care, satiety: 100, weight: 95 }, food("mango")).weight).toBe(100);
  });

  it("comes faster with fat, even when hungry, and slower with greens", () => {
    const hungry = { ...care, satiety: 20 };
    expect(gainOf(hungry, food("nut"))).toBeGreaterThan(gainOf(hungry, food("seeds")));
    expect(gainOf(hungry, food("seeds"))).toBeGreaterThan(0);
    expect(gainOf(hungry, food("banana"))).toBe(0);
    const full = { ...care, satiety: 100 };
    const gains = ["broccoli", "grape", "peanut"].map((id) => gainOf(full, food(id)) / food(id).satiety);
    expect(gains).toEqual([...gains].sort((a, b) => a - b));
    expect(new Set(gains).size).toBe(3);
    // The heaviest parrot is only refused what does not fit.
    expect(refusal({ ...hungry, weight: 100 }, food("nut"))).toBeNull();
  });

  it("knows each food by its nutrition", () => {
    const of = (richness: string) => FOODS.filter((f) => richnessOf(f) === richness).map((f) => f.id);
    expect(of("light")).toEqual(["papaya", "watermelon", "carrot", "broccoli", "kale", "pepper"]);
    expect(of("rich")).toEqual(["seeds", "peanut", "nut", "coconut", "cookie"]);
  });

  it("goes away with time and faster with music", () => {
    const fat = { ...care, weight: 50 };
    expect(weightAt(fat, 5 * HOUR)).toBe(45);
    expect(weightAt(fat, 500 * HOUR)).toBe(0);
    expect(weightAt({ ...fat, at: null }, 5 * HOUR)).toBe(50);
    expect(earn(fat, HOUR).weight).toBeCloseTo(38);
    expect(earn(care, HOUR).weight).toBe(0);
    // Asleep it still earns seeds, but does not dance.
    expect(earn({ ...fat, asleep: true }, HOUR)).toMatchObject({ seeds: 80, weight: 50 });
  });

  it("shows, and so does a full stomach", () => {
    const belly = (satiety: number, weight: number) => bellyOf({ satiety, weight });
    expect(belly(50, 0)).toBe(0);
    expect(belly(100, 0)).toBeGreaterThan(belly(80, 0));
    expect(belly(50, 60)).toBeGreaterThan(belly(100, 0));
    expect(belly(100, 100)).toBe(1);
    expect([0, 15, 45, 75].map(buildOf)).toEqual(["slim", "chubby", "fat", "round"]);
    expect([0, 20, 60, 85].map(appetiteOf)).toEqual(["sick", "hungry", "fed", "full"]);
  });
});

describe("joy", () => {
  it("settles in the middle when all is well", () => {
    expect(joyAt(care, 5 * HOUR, true)).toBe(60);
    expect(joyAt(care, 500 * HOUR, true)).toBe(50);
    expect(joyAt({ ...care, joy: 10 }, 5 * HOUR, true)).toBe(20);
    expect(joyAt({ ...care, asleep: true }, 5 * HOUR, true)).toBe(70);
    expect(joyAt({ ...care, at: 9 * HOUR }, 0, true)).toBe(70);
  });

  it("falls with hunger, more so when sick, but only so far with the app closed", () => {
    const hungry = { ...care, satiety: 20 };
    expect(joyAt(hungry, 5 * HOUR, true)).toBe(50);
    expect(joyAt({ ...hungry, satiety: 0 }, 5 * HOUR, true)).toBe(30);
    expect(joyAt(hungry, 500 * HOUR, true)).toBe(0);
    expect(joyAt(hungry, 500 * HOUR, false)).toBe(25);
    expect(joyAt({ ...hungry, joy: 10 }, HOUR, false)).toBe(10);
  });

  it("comes from food and music", () => {
    expect(feed({ ...care, satiety: 50 }, food("mango")).joy).toBe(76);
    expect(feed({ ...care, satiety: 0 }, food("mango")).joy).toBe(82);
    expect(earn(care, HOUR).joy).toBe(100);
    expect(earn({ ...care, satiety: 0 }, HOUR).joy).toBe(70);
    expect([0, 30, 60, 85].map(spiritOf)).toEqual(["sad", "calm", "happy", "radiant"]);
  });
});

describe("exert", () => {
  const rested = { fatigue: 0, exhausted: false };

  it("tires sooner with every bit of weight", () => {
    const stamina = [0, 15, 45, 75, 100].map(staminaOf);
    expect(stamina).toEqual([...stamina].sort((a, b) => b - a));
    expect(new Set(stamina).size).toBe(5);
    expect(stamina[0]).toBe(900_000);
    expect(stamina[4]).toBeCloseTo(20_000);
    expect(exert(rested, 100, 20_001, 1)).toEqual({ fatigue: 100, exhausted: true });
    expect(exert(rested, 0, 20_000, 1).fatigue).toBeLessThan(3);
  });

  it("stays exhausted until it has recovered, slower when fat", () => {
    const worn = { fatigue: 100, exhausted: true };
    expect(exert(worn, 0, 30_000, -1)).toEqual({ fatigue: 50, exhausted: true });
    expect(exert(worn, 0, 45_000, -1).exhausted).toBe(false);
    expect(exert(worn, 100, 45_000, -1).exhausted).toBe(true);
    expect(exert(worn, 0, 600_000, -1)).toEqual(rested);
  });

  it("ignores a clock set back", () => {
    expect(exert({ fatigue: 40, exhausted: false }, 50, -5000, 1).fatigue).toBe(40);
  });
});
