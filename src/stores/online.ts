import { create } from "zustand";

export const useOnline = create<{ online: boolean }>(() => ({ online: navigator.onLine }));

window.addEventListener("online", () => useOnline.setState({ online: true }));
window.addEventListener("offline", () => useOnline.setState({ online: false }));
