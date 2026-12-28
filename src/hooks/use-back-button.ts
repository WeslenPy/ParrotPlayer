import { useEffect } from "react";
import { onBackButtonPress } from "@tauri-apps/api/app";
import { backend } from "@/lib/backend";
import { isAndroid } from "@/lib/platform";
import { goBack } from "@/stores/ui";

/** Android back: closes what is on top, then returns home, then leaves. */
export function useBackButton() {
  useEffect(() => {
    if (!isAndroid) return;
    const listener = onBackButtonPress(() => {
      const menu = document.querySelector("[role=menu], [role=combobox][aria-expanded=true]");
      if (menu) menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      else if (!goBack()) void backend.moveToBackground();
    });
    return () => void listener.then((l) => l.unregister());
  }, []);
}
