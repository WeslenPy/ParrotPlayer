import { describe, expect, it } from "vitest";
import { append, createQueue, insertNext, removeItem, shuffle, step, unshuffle } from "./queue";
import type { Queue } from "./queue";
import type { Track } from "./types";

const track = (id: string): Track => ({ id, source: "local", title: id, artist: "", duration: 1 });
const queue = (ids: string, index = 0) => createQueue([...ids].map(track), index);
const ids = (q: Queue) => q.items.map((i) => i.track.id).join("");
const any = () => true;

describe("queue", () => {
  it("restores the original order and keeps the current track", () => {
    const shuffled = shuffle(queue("abcde", 2), () => 0);
    expect(ids(shuffled)[0]).toBe("c");
    expect(ids(shuffled)).not.toBe("cabde");
    const restored = unshuffle(shuffled);
    expect(ids(restored)).toBe("abcde");
    expect(restored.index).toBe(2);
  });

  it("keeps tracks inserted while shuffled next to the one playing", () => {
    const q = append(insertNext(shuffle(queue("abc", 1), () => 0), track("x")), track("y"));
    expect(ids(q).slice(0, 2)).toBe("bx");
    expect(ids(unshuffle(q))).toBe("abxcy");
  });

  it("treats the same track queued twice as two entries", () => {
    const q = append(queue("a"), track("a"));
    expect(ids(removeItem(q, q.items[1].key))).toBe("a");
  });

  it("adjusts the index on removal and never removes the current item", () => {
    const q = queue("abc", 1);
    expect(removeItem(q, q.items[0].key)).toMatchObject({ index: 0 });
    expect(removeItem(q, q.items[1].key)).toBe(q);
  });

  it("steps, wraps and skips what cannot be played", () => {
    const q = queue("abc", 2);
    expect(step(q, 1, false, any)).toBe(-1);
    expect(step(q, 1, true, any)).toBe(0);
    expect(step(q, 1, true, (t) => t.id === "b")).toBe(1);
    expect(step(q, -1, false, (t) => t.id === "a")).toBe(0);
    expect(step(q, 1, true, () => false)).toBe(-1);
    expect(step(queue("a"), 1, true, any)).toBe(0);
    expect(step({ items: [], index: -1 }, 1, true, any)).toBe(-1);
  });
});
