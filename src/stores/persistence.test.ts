import { beforeEach, expect, test, vi } from "vitest";
import type { Track } from "@/lib/types";

const backend = vi.hoisted(() => ({ loadState: vi.fn(), saveState: vi.fn() }));
const preferences = vi.hoisted(() => ({ restoreQueue: false }));
const player = vi.hoisted(() => {
  const state = {
    items: [] as unknown[],
    index: -1,
    repeat: "off",
    shuffled: false,
    playing: false,
    loading: false,
    position: 0,
    restore: vi.fn(),
    toggle: vi.fn(),
  };
  return { state, usePlayer: { getState: () => state, subscribe: vi.fn() } };
});
vi.mock("@/lib/backend", () => ({ backend }));
vi.mock("@/lib/notify", () => ({ notify: { bad: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/platform", () => ({ isNative: true, isAndroid: false }));
vi.mock("./player", () => ({ usePlayer: player.usePlayer }));
vi.mock("./preferences", () => ({ usePreferences: { getState: () => preferences, subscribe: vi.fn() } }));

import { continuePlayback, initPersistence, saveForRestart, saveNow } from "./persistence";

const track: Track = { id: "a", source: "audius", title: "a", artist: "", duration: 100 };

/** What the next session finds on disk. */
async function reopen() {
  backend.loadState.mockResolvedValue(backend.saveState.mock.lastCall![0]);
  await initPersistence();
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  backend.saveState.mockResolvedValue(undefined);
  Object.assign(player.state, { items: [{ key: "k", track }], index: 0, playing: true, position: 42 });
});

test("an update goes on from where it was, once", async () => {
  await saveForRestart();
  await reopen();
  expect(player.state.restore).toHaveBeenCalledWith(expect.objectContaining({ index: 0 }), 42);
  player.state.playing = false;
  continuePlayback();
  continuePlayback();
  expect(player.state.toggle).toHaveBeenCalledTimes(1);

  // The mark is gone from the disk too, without the user doing anything.
  await vi.runAllTimersAsync();
  player.state.restore.mockClear();
  await reopen();
  expect(player.state.restore).not.toHaveBeenCalled();
});

test("does not start music that was paused", async () => {
  player.state.playing = false;
  await saveForRestart();
  await reopen();
  continuePlayback();
  expect(player.state.restore).toHaveBeenCalled();
  expect(player.state.toggle).not.toHaveBeenCalled();
});

test("forgets it after ten minutes or when the update did not happen", async () => {
  await saveForRestart();
  vi.advanceTimersByTime(11 * 60_000);
  await reopen();
  await saveForRestart();
  await saveNow();
  await reopen();
  continuePlayback();
  expect(player.state.restore).not.toHaveBeenCalled();
  expect(player.state.toggle).not.toHaveBeenCalled();
});
