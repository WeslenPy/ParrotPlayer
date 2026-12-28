import { describe, expect, it } from "vitest";
import { forget, remember, suggest } from "./search-history";

describe("search history", () => {
  it("puts the latest search first", () => {
    expect(remember(["a"], "b")).toEqual(["b", "a"]);
  });

  it("moves a repeated search instead of duplicating it", () => {
    expect(remember(["queen", "Canção"], "  cancao ")).toEqual(["cancao", "queen"]);
  });

  it("ignores blank searches", () => {
    const history = ["a"];
    expect(remember(history, "   ")).toBe(history);
  });

  it("drops the oldest when full", () => {
    let history: string[] = [];
    for (let i = 0; i < 60; i++) history = remember(history, `busca ${i}`);
    expect(history).toHaveLength(50);
    expect(history[0]).toBe("busca 59");
    expect(history.at(-1)).toBe("busca 10");
  });

  it("forgets one search", () => {
    expect(forget(["a", "b"], "A")).toEqual(["b"]);
  });

  it("suggests what contains the text, except the text itself", () => {
    const history = ["João Gilberto", "queen", "joao"];
    expect(suggest(history, "joao")).toEqual(["João Gilberto"]);
    expect(suggest(history, "")).toEqual(history);
  });
});
