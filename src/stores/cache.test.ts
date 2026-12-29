import { beforeEach, expect, test, vi } from "vitest";
import type { Track } from "@/lib/types";

const backend = vi.hoisted(() => ({
  cacheTrack: vi.fn(),
  uncacheTrack: vi.fn(),
  clearCache: vi.fn(),
}));
const preferences = vi.hoisted(() => ({ keepStreams: true, keepOn: "wifi" }));
vi.mock("@/lib/backend", () => ({ backend }));
vi.mock("@/lib/notify", () => ({ notify: { bad: vi.fn(), info: vi.fn() }, notifyDelivered: vi.fn(), notifyDownloading: vi.fn() }));
vi.mock("@/lib/platform", () => ({ isNative: true, isAndroid: true }));
vi.mock("./preferences", () => ({ usePreferences: { getState: () => preferences } }));

import { useCache } from "./cache";
import { useLibrary } from "./library";

const track = (id: string, source: Track["source"] = "audius"): Track => ({
  id,
  source,
  title: id,
  artist: "",
  duration: 100,
});
const saved = (id: string) => ({ id, path: `/${id}.mp3`, size: 1 });
const { keep, forget, clear } = useCache.getState();
const ids = () => Object.keys(useCache.getState().cached);

beforeEach(() => {
  vi.resetAllMocks();
  preferences.keepStreams = true;
  useCache.setState({ cached: {} });
  useLibrary.setState({ downloadsById: {} });
  backend.cacheTrack.mockImplementation(async ({ id }: Track) => saved(id));
  backend.uncacheTrack.mockResolvedValue(undefined);
});

test("keeps a track once", async () => {
  await keep(track("a"));
  await keep(track("a"));
  expect(ids()).toEqual(["a"]);
  expect(backend.cacheTrack).toHaveBeenCalledTimes(1);
  expect(backend.cacheTrack).toHaveBeenCalledWith(track("a"), "wifi");
  await keep(track("y", "youtube"));
  expect(ids()).toEqual(["a", "y"]);
});

test("leaves out other sources, downloads and those who turned it off", async () => {
  await keep(track("r", "radio"));
  await keep(track("l", "local"));
  useLibrary.setState({ downloadsById: { d: { ...track("d"), path: "d", size: 1 } } });
  await keep(track("d"));
  preferences.keepStreams = false;
  await keep(track("a"));
  expect(backend.cacheTrack).not.toHaveBeenCalled();
});

test("a failure is quiet and can be tried again", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  backend.cacheTrack.mockRejectedValueOnce("sem rede");
  await keep(track("a"));
  expect(ids()).toEqual([]);
  await keep(track("a"));
  expect(ids()).toEqual(["a"]);
});

test("forgets one, and clears all but what is in use", async () => {
  for (const id of ["a", "b", "c"]) await keep(track(id));
  forget("a");
  expect(backend.uncacheTrack).toHaveBeenCalledWith("a");
  expect(ids()).toEqual(["b", "c"]);
  backend.clearCache.mockResolvedValue([saved("c")]);
  await clear();
  expect(ids()).toEqual(["c"]);
});
