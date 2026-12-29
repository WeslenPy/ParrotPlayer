import { beforeEach, expect, test, vi } from "vitest";
import type { DownloadedTrack, Track } from "@/lib/types";

const backend = vi.hoisted(() => ({ downloadTrack: vi.fn(), cancelDownload: vi.fn() }));
vi.mock("@/lib/backend", () => ({ backend }));
vi.mock("@/lib/notify", () => ({ notify: { bad: vi.fn(), info: vi.fn() }, notifyDelivered: vi.fn(), notifyDownloading: vi.fn() }));
vi.mock("@/lib/platform", () => ({ isNative: true, isAndroid: false }));
vi.mock("./preferences", () => ({ usePreferences: {} }));

import { restorePending, resumeDownloads, useLibrary } from "./library";

const track = (id: string): Track => ({ id, source: "youtube", title: id, artist: "", duration: 1 });
const saved = (id: string): DownloadedTrack => ({ ...track(id), path: id, size: 1 });
const state = () => useLibrary.getState();
const pending = () => state().pending.map((p) => [p.track.id, p.error]);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("navigator", { onLine: true });
  useLibrary.setState({ downloads: [], downloadsById: {}, pending: [], progress: {} });
});

test("a download is pending until it finishes", async () => {
  backend.downloadTrack.mockResolvedValue(saved("a"));
  const done = state().download(track("a"));
  expect(pending()).toEqual([["a", undefined]]);
  await done;
  expect(pending()).toEqual([]);
  expect(state().downloads.map((d) => d.id)).toEqual(["a"]);
  expect(state().progress).toEqual({});
});

test("a failure stays in its place and can be tried again", async () => {
  restorePending([{ track: track("a") }, { track: track("b") }]);
  backend.downloadTrack.mockRejectedValueOnce("sem rede").mockResolvedValueOnce(saved("a"));
  await state().download(track("a"));
  expect(pending()).toEqual([["a", "sem rede"], ["b", undefined]]);
  await state().download(track("a"));
  expect(pending()).toEqual([["b", undefined]]);
});

test("cancelling takes it out of the list", async () => {
  let reject = (_: string) => {};
  backend.downloadTrack.mockReturnValue(new Promise((_, no) => (reject = no)));
  const done = state().download(track("a"));
  state().cancelDownload(track("a"));
  expect(backend.cancelDownload).toHaveBeenCalledWith("a");
  reject("Download cancelado");
  await done;
  expect(pending()).toEqual([]);
  expect(state().progress).toEqual({});
});

test("continues what was interrupted, not what failed or finished", () => {
  backend.downloadTrack.mockReturnValue(new Promise(() => {}));
  useLibrary.setState({ downloadsById: { done: saved("done") } });
  restorePending([{ track: track("done") }, { track: track("cut") }, { track: track("bad"), error: "x" }]);
  resumeDownloads();
  expect(pending()).toEqual([["cut", undefined], ["bad", "x"]]);
  expect(Object.keys(state().progress)).toEqual(["cut"]);
});

test("offline, the interrupted ones wait", () => {
  vi.stubGlobal("navigator", { onLine: false });
  restorePending([{ track: track("cut") }]);
  resumeDownloads();
  expect(backend.downloadTrack).not.toHaveBeenCalled();
  expect(pending()).toEqual([["cut", undefined]]);
});
