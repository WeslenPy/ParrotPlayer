import { expect, test } from "vitest";
import { describeRelease } from "./release-manifest.mjs";

const INSTALLERS = [
  "ParrotPlayer-0.1.7-1.x86_64.rpm",
  "ParrotPlayer_0.1.7_amd64.AppImage",
  "ParrotPlayer_0.1.7_amd64.deb",
  "ParrotPlayer_0.1.7_x64-update.exe",
  "ParrotPlayer_0.1.7_x64-update.msi",
];
const NAMES = [
  // The complete ones, for who does not have the app yet.
  "ParrotPlayer_0.1.7_x64-setup.exe",
  "ParrotPlayer_0.1.7_x64_en-US.msi",
  ...INSTALLERS,
  ...INSTALLERS.map((name) => `${name}.sig`),
  ...["arm", "arm64", "universal", "x86_64"].map((arch) => `ParrotPlayer_0.1.7_android-${arch}.apk`),
];
const read = (name) => Buffer.from(`${name}\n`);

test("describes every installer", () => {
  const { latest, android } = describeRelease(NAMES, "0.1.7", read);
  const base = "https://github.com/WeslenPy/ParrotPlayer/releases/download/v0.1.7";
  expect(latest.version).toBe("0.1.7");
  expect(Object.keys(latest.platforms)).toHaveLength(5);
  expect(latest.platforms["windows-x86_64-nsis"]).toEqual({
    url: `${base}/ParrotPlayer_0.1.7_x64-update.exe`,
    signature: "ParrotPlayer_0.1.7_x64-update.exe.sig",
  });
  expect(android.files.arm.url).toBe(`${base}/ParrotPlayer_0.1.7_android-arm.apk`);
  expect(android.files.arm64.size).toBe(read("ParrotPlayer_0.1.7_android-arm64.apk").length);
  expect(android.files.arm64.sha256).toMatch(/^[0-9a-f]{64}$/);
});

test("refuses an incomplete release or one of another version", () => {
  for (const missing of ["ParrotPlayer_0.1.7_x64-update.exe.sig", "ParrotPlayer_0.1.7_android-arm64.apk"]) {
    expect(() => describeRelease(NAMES.filter((name) => name !== missing), "0.1.7", read)).toThrow(/expected one/);
  }
  expect(() => describeRelease(NAMES, "0.1.8", read)).toThrow(/not of version/);
});
