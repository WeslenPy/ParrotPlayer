import { isTauri } from "@tauri-apps/api/core";

/** False under plain `pnpm dev`, where only the online features work. */
export const isNative = isTauri();

export const isAndroid = isNative && /android/i.test(navigator.userAgent);

/** yt-dlp only runs on desktop systems. */
export const hasResolver = isNative && !isAndroid;

/** How the interface refers to the machine it runs on. */
export const onDevice = isAndroid ? "No aparelho" : "No computador";
