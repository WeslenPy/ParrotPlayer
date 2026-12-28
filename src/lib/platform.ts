import { isTauri } from "@tauri-apps/api/core";

/** False under plain `pnpm dev`, where only the online features work. */
export const isNative = isTauri();

export const isAndroid = isNative && /android/i.test(navigator.userAgent);

/** yt-dlp ships with the app, on desktop as on Android. */
export const hasResolver = isNative;

/** How the interface refers to the machine it runs on. */
export const onDevice = isAndroid ? "No aparelho" : "No computador";
