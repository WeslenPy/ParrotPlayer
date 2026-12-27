import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { usePreferences } from "@/stores/preferences";
import type { Theme } from "@/stores/preferences";
import { isAndroid, isNative } from "./platform";

export const THEMES: { value: Theme; label: string }[] = [
  { value: "dark", label: "Escuro" },
  { value: "light", label: "Claro" },
];

/** Title bar on desktop; system bars and the area behind them on Android. */
async function applyToSystem(theme: Theme) {
  if (isAndroid) await invoke("plugin:player|theme", { light: theme === "light" });
  else if (isNative) await getCurrentWindow().setTheme(theme);
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  applyToSystem(theme).catch((error) => console.error("theme:", error?.message ?? error));
}

/** Applies the saved theme and follows its changes. */
export function initTheme() {
  apply(usePreferences.getState().theme);
  usePreferences.subscribe((now, before) => {
    if (now.theme !== before.theme) apply(now.theme);
  });
}
