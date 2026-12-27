import { useSyncExternalStore } from "react";

// Same condition as the `compact` variant in index.css.
const query = window.matchMedia("(max-width: 767.98px), (max-height: 499.98px)");

function subscribe(onChange: () => void) {
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True on phones, in either orientation, and in small windows. */
export const useCompact = () => useSyncExternalStore(subscribe, () => query.matches);
