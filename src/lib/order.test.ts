import { expect, test } from "vitest";
import { arrange, merge, move } from "./order";

const arranged = (items: string, order: string) => arrange([...items], [...order], (id) => id).join("");

test("follows the order, with what is new at the end", () => {
  expect(arranged("abcd", "ca")).toBe("cabd");
  expect(arranged("abc", "")).toBe("abc");
  expect(arranged("ab", "zba")).toBe("ba");
});

test("moves one entry both ways", () => {
  expect(move(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
  expect(move(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
});

test("a partial order leaves the others in their places", () => {
  expect(merge(["f", "l", "d", "1", "2"], ["2", "f", "1"])).toEqual(["2", "l", "d", "f", "1"]);
  expect(merge(["a", "b"], ["gone", "b", "a"])).toEqual(["b", "a"]);
});
