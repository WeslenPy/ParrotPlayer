// Places yt-dlp where Tauri expects the programs it bundles (`externalBin`).
//
//   node scripts/fetch-ytdlp.mjs            only if missing
//   node scripts/fetch-ytdlp.mjs --latest   also replaces an outdated copy
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RELEASE = "https://github.com/yt-dlp/yt-dlp/releases/latest/download";
const DIR = fileURLToPath(new URL("../src-tauri/binaries/", import.meta.url));
/** Takes the place of the older copy inside the youtubedl-android library. */
const ANDROID_FILE = fileURLToPath(
  new URL("../src-tauri/gen/android/app/src/main/res/raw/ytdlp", import.meta.url),
);

/** Standalone build published for each target. */
const ASSETS = {
  "x86_64-pc-windows-msvc": "yt-dlp.exe",
  "i686-pc-windows-msvc": "yt-dlp_x86.exe",
  "aarch64-pc-windows-msvc": "yt-dlp_arm64.exe",
  "x86_64-unknown-linux-gnu": "yt-dlp_linux",
  "aarch64-unknown-linux-gnu": "yt-dlp_linux_aarch64",
  "x86_64-apple-darwin": "yt-dlp_macos",
  "aarch64-apple-darwin": "yt-dlp_macos",
  "universal-apple-darwin": "yt-dlp_macos",
};

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function download(name, seconds) {
  const response = await fetch(`${RELEASE}/${name}`, {
    signal: AbortSignal.timeout(seconds * 1000),
  });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  // Set by the Tauri CLI when it runs this script.
  const target =
    process.env.TAURI_ENV_TARGET_TRIPLE ??
    /^host: (.+)$/m.exec(execFileSync("rustc", ["-vV"], { encoding: "utf8" }))[1].trim();
  if (/ios/.test(target)) return;
  const isAndroid = /android/.test(target);
  // The Python version, which runs on any architecture.
  const asset = isAndroid ? "yt-dlp" : ASSETS[target];
  if (!asset) throw new Error(`no yt-dlp build for ${target}`);

  // A universal macOS build also compiles each architecture by itself.
  const targets =
    target === "universal-apple-darwin"
      ? Object.keys(ASSETS).filter((t) => t.endsWith("apple-darwin"))
      : [target];
  const files = isAndroid
    ? [ANDROID_FILE]
    : targets.map(
        (t) => `${DIR}parrotplayer-yt-dlp-${t}${t.includes("windows") ? ".exe" : ""}`,
      );
  const complete = files.every((file) => existsSync(file));
  if (complete && !process.argv.includes("--latest")) return;

  try {
    const sums = (await download("SHA2-256SUMS", 30)).toString();
    const expected = sums
      .split("\n")
      .map((line) => line.trim().split(/\s+/))
      .find(([, name]) => name === asset)?.[0];
    if (!expected) throw new Error(`no checksum for ${asset}`);
    if (complete && files.every((file) => sha256(readFileSync(file)) === expected)) return;

    console.log(`Downloading ${asset}…`);
    const bytes = await download(asset, 600);
    if (sha256(bytes) !== expected) throw new Error(`${asset} does not match its checksum`);
    for (const file of files) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(`${file}.part`, bytes, { mode: 0o755 });
      renameSync(`${file}.part`, file);
    }
  } catch (error) {
    // An older copy still works, and the app updates it later.
    if (!complete) throw error;
    console.warn(`Keeping the current yt-dlp: ${error.message}`);
  }
}

main().catch((error) => {
  console.error(`Could not get yt-dlp: ${error.message}`);
  process.exitCode = 1;
});
