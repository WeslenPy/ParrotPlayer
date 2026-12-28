import { describe, expect, it } from "vitest";
import { createQueue } from "@/lib/queue";
import type { Track } from "@/lib/types";
import { hears, senseCollection, senseLibrary, sensePlayer, senseUi } from "./senses";
import type { PlayerView } from "./senses";

const track = (id: string): Track => ({ id, source: "local", title: id, artist: "", duration: 100 });
const { items } = createQueue(["a", "b", "c"].map(track), 0);
const player: PlayerView = {
  items,
  index: 0,
  playing: true,
  loading: false,
  position: 50,
  duration: 100,
  repeat: "off",
  shuffled: false,
  muted: false,
  failures: 0,
};
const sense = (now: Partial<PlayerView>, before: Partial<PlayerView> = {}, heard = true) =>
  sensePlayer({ ...player, ...before, ...now }, { ...player, ...before }, heard)?.kind;

describe("sensePlayer", () => {
  it("notices music cut short, but not what had not begun", () => {
    expect(sense({ playing: false })).toBe("cut");
    expect(sense({ playing: false }, {}, false)).toBeUndefined();
    expect(sense({ position: 50.3 })).toBeUndefined();
  });

  it("tells next from previous, also around the ends of the queue", () => {
    expect(sense({ index: 1, position: 0 })).toBe("next");
    expect(sense({ index: 0, position: 0 }, { index: 1 })).toBe("previous");
    expect(sense({ index: 0, position: 0 }, { index: 2 })).toBe("next");
    expect(sense({ index: 2, position: 0 })).toBe("previous");
  });

  it("notices jumps in both directions", () => {
    const jump = (position: number) => sensePlayer({ ...player, position }, player, true);
    expect(jump(80)).toEqual({ kind: "seek", facing: 1 });
    expect(jump(10)).toEqual({ kind: "seek", facing: -1 });
  });

  it("tells the end of the queue from a pause and from a repetition", () => {
    const end = { position: 99.8 };
    expect(sense({ playing: false }, end)).toBeUndefined();
    expect(sense({ position: 0 }, { ...end, playing: false })).toBe("finished");
    expect(sense({ position: 0 }, { ...end, playing: false, repeat: "one" })).toBeUndefined();
    expect(sense({ index: 1, position: 0 }, { ...end, playing: false })).toBe("next");
  });

  it("notices the queue and its modes", () => {
    expect(sense({ items: [...items, ...createQueue([track("d")], 0).items] })).toBe("enqueued");
    expect(sense({ items: items.slice(0, 2) })).toBe("swept");
    expect(sense({ items: createQueue([track("d")], 0).items })).toBeUndefined();
    expect(sense({ shuffled: true, items: [items[0], items[2], items[1]] })).toBe("shuffle");
    expect(sense({ shuffled: false }, { shuffled: true })).toBeUndefined();
    expect(sense({ repeat: "all" })).toBe("repeat");
    expect(sense({ repeat: "one" })).toBe("repeat-one");
    expect(sense({ muted: true })).toBe("mute");
    expect(sense({ failures: 1, playing: false })).toBe("failed");
  });
});

describe("hears", () => {
  const hear = (was: boolean, now: Partial<PlayerView>, before: Partial<PlayerView> = {}) =>
    hears(was, { ...player, ...before, ...now }, { ...player, ...before });

  it("waits for the clock of the track to move", () => {
    expect(hear(false, { loading: true }, { playing: false })).toBe(false);
    expect(hear(false, { playing: true, loading: false }, { playing: false, loading: true })).toBe(false);
    expect(hear(false, { volume: 1 } as Partial<PlayerView>)).toBe(false);
    expect(hear(false, { position: 50.2 })).toBe(true);
    expect(hear(true, {})).toBe(true);
  });

  it("stops with a pause, buffering or another track", () => {
    expect(hear(true, { playing: false })).toBe(false);
    expect(hear(true, { loading: true })).toBe(false);
    expect(hear(true, { index: 1, position: 0 })).toBe(false);
  });
});

it("notices favorites and playlists", () => {
  const list = (id: string, name: string, tracks: Track[] = []) => ({ id, name, tracks });
  const before = { favorites: [track("a")], playlists: [list("1", "x")] };
  const kind = (now: Partial<typeof before>) => senseCollection({ ...before, ...now }, before)?.kind;
  expect(kind({ favorites: [] })).toBe("unfavorite");
  expect(kind({ favorites: [track("a"), track("b")] })).toBe("favorite");
  expect(kind({ playlists: [...before.playlists, list("2", "y")] })).toBe("playlist-created");
  expect(kind({ playlists: [] })).toBe("playlist-deleted");
  expect(kind({ playlists: [list("1", "x", [track("a")])] })).toBe("playlist-added");
  expect(kind({ playlists: [list("1", "z")] })).toBe("playlist-changed");
  expect(kind({})).toBeUndefined();
});

it("tells a finished download from a cancelled one", () => {
  const before = { tracks: [], downloads: [], downloadsById: {}, progress: { a: 0.5 } };
  const saved = { ...before, downloads: [1], downloadsById: { a: 1 } };
  expect(senseLibrary(saved, before)?.kind).toBe("downloaded");
  expect(senseLibrary({ ...saved, progress: {} }, saved)).toBeNull();
  expect(senseLibrary({ ...before, progress: {} }, before)?.kind).toBe("download-failed");
  expect(senseLibrary({ ...before, progress: { a: 0.6 } }, before)).toBeNull();
  expect(senseLibrary({ ...before, tracks: [1] }, before)?.kind).toBe("new-music");
});

it("notices where the user goes", () => {
  const before = { view: { name: "discover" } as const, panel: null, queueOpen: false };
  expect(senseUi({ ...before, view: { name: "discover" } }, before)).toBeNull();
  expect(senseUi({ ...before, view: { name: "radio" } }, before)?.kind).toBe("view-radio");
  expect(senseUi({ ...before, view: { name: "playlist", id: "1" } }, before)?.kind).toBe("view");
  expect(senseUi({ ...before, panel: "queue" }, before)?.kind).toBe("peek");
  expect(senseUi({ ...before, queueOpen: true }, before)?.kind).toBe("peek");
});
