import { create } from "zustand";

export const useOnline = create<{ online: boolean }>(() => ({ online: navigator.onLine }));

/** Servers that the app uses anyway. Any answer will do, even an error. */
const PROBES = [
  "https://api.audius.co/",
  "https://de1.api.radio-browser.info/json/stats",
  "https://de2.api.radio-browser.info/json/stats",
];

/** Tests the internet for real; the system only knows about the network. */
export const hasInternet = () =>
  Promise.any(
    PROBES.map((url) =>
      fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(6000) }),
    ),
  ).then(
    () => true,
    () => false,
  );

window.addEventListener("online", () => useOnline.setState({ online: true }));
window.addEventListener("offline", () => useOnline.setState({ online: false }));
