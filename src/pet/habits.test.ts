import { describe, expect, it } from "vitest";
import { IDLE_HABITS, accepts, danceOf, lookOf, moodOf, pickIdle } from "./habits";
import type { Situation } from "./habits";

const calm: Situation = {
  held: false,
  loading: false,
  searching: false,
  playing: false,
  scanning: false,
  downloading: false,
  quietFor: 0,
  hour: 15,
};
const music = { trackId: "audius:1", radio: false, volume: 0.8, muted: false };

describe("moodOf", () => {
  it("follows the order of priority", () => {
    const all = {
      ...calm,
      held: true,
      loading: true,
      searching: true,
      playing: true,
      scanning: true,
      downloading: true,
      quietFor: Infinity,
    };
    expect(moodOf(all)).toBe("held");
    expect(moodOf({ ...all, held: false })).toBe("waiting");
    expect(moodOf({ ...all, held: false, loading: false })).toBe("searching");
    expect(moodOf({ ...calm, playing: true, downloading: true, quietFor: Infinity })).toBe("dancing");
    expect(moodOf({ ...calm, downloading: true, quietFor: Infinity })).toBe("downloading");
  });

  it("falls asleep in two steps, twice as fast at night", () => {
    expect(moodOf({ ...calm, quietFor: 59_000 })).toBe("idle");
    expect(moodOf({ ...calm, quietFor: 60_000 })).toBe("sleepy");
    expect(moodOf({ ...calm, quietFor: 120_000 })).toBe("asleep");
    expect(moodOf({ ...calm, quietFor: 60_000, hour: 23 })).toBe("asleep");
    expect(moodOf({ ...calm, quietFor: 30_000, hour: 5 })).toBe("sleepy");
  });
});

describe("dances", () => {
  it("gives a track the same dance every time, and uses all of them", () => {
    expect(danceOf("audius:abc")).toBe(danceOf("audius:abc"));
    const used = new Set(Array.from({ length: 50 }, (_, i) => danceOf(`audius:${i}`)));
    expect(used.size).toBe(4);
  });

  it("follows the volume", () => {
    expect(lookOf("dancing", { ...music, volume: 1 }).head).toBe("bang");
    expect(lookOf("dancing", { ...music, volume: 0.1 }).body).toBe("tiptoe");
    expect(lookOf("dancing", { ...music, muted: true })).toEqual({ body: "sway", phones: "off" });
    expect(lookOf("dancing", { ...music, radio: true }).props).toContain("antenna");
  });
});

describe("accepts", () => {
  it("only lets go for the same or a higher priority", () => {
    expect(accepts("favorite", 0, "dancing", "next", null)).toBe(true);
    expect(accepts("view", 0, "dancing", "next", null)).toBe(false);
    expect(accepts("pause", 0, "idle", "failed", null)).toBe(false);
  });

  it("does not repeat itself at once", () => {
    const last = { kind: "favorite", at: 1000 } as const;
    expect(accepts("favorite", 2000, "idle", null, last)).toBe(false);
    expect(accepts("favorite", 2500, "idle", null, last)).toBe(true);
    expect(accepts("unfavorite", 1100, "idle", null, last)).toBe(true);
  });

  it("keeps small habits for when it rests, and none while held", () => {
    expect(accepts("scroll-down", 0, "dancing", null, null)).toBe(false);
    expect(accepts("scroll-down", 0, "idle", null, null)).toBe(true);
    expect(accepts("pat", 0, "held", null, null)).toBe(false);
  });
});

it("never picks the same idle habit twice in a row", () => {
  for (const previous of IDLE_HABITS) {
    for (let i = 0; i < 10; i++) expect(pickIdle(previous, i / 10)).not.toBe(previous);
  }
});
