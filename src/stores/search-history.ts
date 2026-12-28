import { create } from "zustand";
import { persist } from "zustand/middleware";
import { forget, remember } from "@/lib/search-history";

/** What was searched in Descobrir, most recent first. */
export const useSearchHistory = create<{ items: string[] }>()(
  persist(() => ({ items: [] as string[] }), { name: "parrotplayer.searches" }),
);

export const rememberSearch = (text: string) =>
  useSearchHistory.setState((s) => ({ items: remember(s.items, text) }));
export const forgetSearch = (text: string) =>
  useSearchHistory.setState((s) => ({ items: forget(s.items, text) }));
export const clearSearches = () => useSearchHistory.setState({ items: [] });
