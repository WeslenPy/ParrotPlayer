import { isNative } from "./platform";

/**
 * Hides the browser menu of the webview, with items such as Refresh, Print and
 * Inspect. Text fields keep it, because it is a way to copy and paste.
 */
export function disableContextMenu() {
  if (!isNative) return;
  window.addEventListener("contextmenu", (event) => {
    if (!(event.target as Element).closest("input, textarea")) event.preventDefault();
  });
}
