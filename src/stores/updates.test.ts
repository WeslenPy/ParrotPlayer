import { beforeEach, expect, test, vi } from "vitest";
import type { AppUpdate } from "@/lib/backend";

const backend = vi.hoisted(() => ({
  onAppUpdate: vi.fn(),
  getAppUpdate: vi.fn(),
  installAppUpdate: vi.fn(),
  takeUpdateFailure: vi.fn(),
}));
const notify = vi.hoisted(() => ({ good: vi.fn(), bad: vi.fn() }));
const persistence = vi.hoisted(() => ({ saveForRestart: vi.fn(), saveNow: vi.fn() }));
vi.mock("@/lib/backend", () => ({ backend }));
vi.mock("@/lib/notify", () => ({ notify }));
vi.mock("@/lib/platform", () => ({ isNative: true, isAndroid: false }));
vi.mock("./library", () => ({ useLibrary: { getState: () => ({ progress: {} }) } }));
vi.mock("./persistence", () => persistence);

import { readyVersion, useUpdates } from "./updates";

const ready = (version: string): AppUpdate => ({
  current: "1.0.0",
  automatic: true,
  phase: { kind: "ready", version },
});

beforeEach(() => {
  vi.resetAllMocks();
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  });
  persistence.saveForRestart.mockResolvedValue(undefined);
  persistence.saveNow.mockResolvedValue(undefined);
  useUpdates.setState({ info: null, installing: false });
});

test("announces each version once", async () => {
  backend.getAppUpdate.mockResolvedValue(ready("1.1.0"));
  await useUpdates.getState().init();
  await useUpdates.getState().init();
  expect(notify.good).toHaveBeenCalledTimes(1);
  expect(readyVersion(useUpdates.getState())).toBe("1.1.0");

  backend.onAppUpdate.mock.calls[0][0](ready("1.2.0"));
  expect(notify.good).toHaveBeenCalledTimes(2);
});

test("saves before installing, and goes on when it fails", async () => {
  backend.installAppUpdate.mockRejectedValue("no");
  await useUpdates.getState().install();
  expect(persistence.saveForRestart).toHaveBeenCalledBefore(backend.installAppUpdate);
  expect(notify.bad).toHaveBeenCalledTimes(1);
  expect(persistence.saveNow).toHaveBeenCalledTimes(1);
  expect(useUpdates.getState().installing).toBe(false);
});

test("does not install when the session could not be saved", async () => {
  persistence.saveForRestart.mockRejectedValue("disk full");
  await useUpdates.getState().install();
  expect(backend.installAppUpdate).not.toHaveBeenCalled();
});

test("keeps the position while the user decides, and stops after a refusal", async () => {
  vi.useFakeTimers();
  let refuse = () => {};
  backend.installAppUpdate.mockReturnValue(new Promise<void>((resolve) => (refuse = resolve)));
  const done = useUpdates.getState().install();
  await vi.advanceTimersByTimeAsync(5000);
  expect(persistence.saveForRestart).toHaveBeenCalledTimes(3);
  refuse();
  await done;
  await vi.advanceTimersByTimeAsync(5000);
  expect(persistence.saveForRestart).toHaveBeenCalledTimes(3);
  expect(notify.bad).not.toHaveBeenCalled();
  vi.useRealTimers();
});

test("tells why the last installation failed", async () => {
  backend.getAppUpdate.mockResolvedValue(ready("1.1.0"));
  backend.takeUpdateFailure.mockResolvedValue("1603");
  await useUpdates.getState().init();
  expect(notify.bad).toHaveBeenCalledWith(expect.objectContaining({ description: "1603" }));
});
