// Describes a release to the apps already installed: latest.json for the updater of
// Tauri, with the signature of each installer, and android.json for UpdaterPlugin.kt.
//
//   node scripts/release-manifest.mjs <folder with the installers> <version>

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { argv } from "node:process";
import { pathToFileURL } from "node:url";

const RELEASES = "https://github.com/WeslenPy/ParrotPlayer/releases/download";

const DESKTOP = {
  // without WebView2, which who updates already has
  "windows-x86_64-nsis": "-update.exe",
  "windows-x86_64-msi": "-update.msi",
  "linux-x86_64-appimage": ".AppImage",
  "linux-x86_64-deb": ".deb",
  "linux-x86_64-rpm": ".rpm",
};
const ANDROID = ["arm64", "arm", "x86_64", "universal"];

/** `read` returns the content of a file. */
export function describeRelease(names, version, read, date = new Date()) {
  const url = (name) => `${RELEASES}/v${version}/${encodeURIComponent(name)}`;
  const only = (ending) => {
    const found = names.filter((name) => name.endsWith(ending));
    // An app without its file here would never be updated again.
    if (found.length !== 1) throw new Error(`expected one file ending in ${ending}, found ${found.length}`);
    if (!found[0].includes(version)) throw new Error(`${found[0]} is not of version ${version}`);
    return found[0];
  };

  const platforms = {};
  for (const [target, ending] of Object.entries(DESKTOP)) {
    const name = only(ending);
    platforms[target] = { url: url(name), signature: read(only(`${ending}.sig`)).toString().trim() };
  }
  const files = {};
  for (const arch of ANDROID) {
    const name = only(`_android-${arch}.apk`);
    const content = read(name);
    files[arch] = {
      url: url(name),
      size: content.length,
      sha256: createHash("sha256").update(content).digest("hex"),
    };
  }
  return {
    latest: { version, pub_date: date.toISOString(), platforms },
    android: { version, files },
  };
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  const [folder, version] = argv.slice(2);
  if (!folder || !version) throw new Error("usage: release-manifest.mjs <folder> <version>");
  const { latest, android } = describeRelease(readdirSync(folder), version, (name) => readFileSync(join(folder, name)));
  writeFileSync(join(folder, "latest.json"), JSON.stringify(latest, null, 2));
  writeFileSync(join(folder, "android.json"), JSON.stringify(android, null, 2));
  console.log(`described v${version}`);
}
