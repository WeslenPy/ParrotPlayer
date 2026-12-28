import { describe, expect, it } from "vitest";
import { PLAIN, SLOTS, WARDROBE, buy, colorsOf, itemOf, wear } from "./wardrobe";
import type { Closet } from "./wardrobe";

const closet: Closet = { seeds: 100, owned: [], outfit: PLAIN };

describe("buy", () => {
  it("charges once and puts it on", () => {
    const after = buy(closet, "head", "cap");
    expect(after.seeds).toBe(60);
    expect(after.outfit.head).toBe("cap");
    expect(buy(after, "head", "cap")).toBe(after);
  });

  it("never leaves a debt", () => {
    expect(buy(closet, "head", "crown")).toBe(closet);
    expect(buy({ ...closet, seeds: 40 }, "head", "cap").seeds).toBe(0);
  });

  it("does not know what is not in the catalog", () => {
    expect(buy(closet, "head", "halo")).toBe(closet);
  });

  it("tells apart items of the same name in different groups", () => {
    const after = buy(closet, "phones", "orange");
    expect(after.owned).toEqual(["phones/orange"]);
    expect(after.outfit.pocket).toBe("orange");
  });
});

describe("wear", () => {
  it("only wears what it has", () => {
    expect(wear(closet, "head", "cap")).toBe(closet);
    expect(wear(closet, "phones", "black").outfit.phones).toBe("black");
    const bought = wear(buy(closet, "head", "cap"), "head", "none");
    expect(bought.outfit.head).toBe("none");
    expect(wear(bought, "head", "cap").outfit.head).toBe("cap");
  });
});

it("starts with something free in every group, without repeated ids", () => {
  for (const slot of SLOTS) {
    expect(WARDROBE[slot][0].price).toBe(0);
    expect(new Set(WARDROBE[slot].map((item) => item.id)).size).toBe(WARDROBE[slot].length);
  }
});

it("falls back to the original for unknown items", () => {
  expect(itemOf("feathers", "dodo").id).toBe("original");
  expect(colorsOf({ ...PLAIN, feathers: "dodo" })).toEqual(colorsOf(PLAIN));
});
