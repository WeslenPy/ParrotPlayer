import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { CachedTrack } from "@/lib/backend";
import { notify } from "@/lib/notify";
import { isAndroid, isNative } from "@/lib/platform";
import { canDownload } from "@/lib/providers";
import type { Track } from "@/lib/types";
import { useLibrary } from "./library";
import { usePreferences } from "./preferences";

interface CacheState {
  /** Remote tracks kept on disk after being played, by id. */
  cached: Record<string, CachedTrack>;
  init: () => Promise<void>;
  /** Fetches a track in background, so that next time it plays from the disk. */
  keep: (track: Track) => Promise<void>;
  /** Drops a copy that does not play. */
  forget: (id: string) => void;
  clear: () => Promise<void>;
}

const byId = (tracks: CachedTrack[]) => Object.fromEntries(tracks.map((t) => [t.id, t]));

export const useCache = create<CacheState>((set, get) => ({
  cached: {},

  async init() {
    if (isNative) set({ cached: byId(await backend.listCached()) });
  },

  async keep(track) {
    const { keepStreams, keepOn } = usePreferences.getState();
    if (!isNative || !canDownload(track) || !keepStreams) return;
    if (get().cached[track.id] || useLibrary.getState().downloadsById[track.id]) return;
    try {
      const saved = await backend.cacheTrack(track, isAndroid ? keepOn : "any");
      set((s) => ({ cached: { ...s.cached, [saved.id]: saved } }));
    } catch (error) {
      // The music goes on, and the next time it plays is another chance.
      console.warn(`could not keep ${track.id}:`, error);
    }
  },

  forget(id) {
    set((s) => {
      const { [id]: _, ...cached } = s.cached;
      return { cached };
    });
    backend.uncacheTrack(id).catch((error) => console.warn(`could not forget ${id}:`, error));
  },

  async clear() {
    try {
      const left = await backend.clearCache();
      set({ cached: byId(left) });
      if (left.length) notify.info({ pose: "swept", title: "Algumas músicas guardadas estão em uso e não foram apagadas" });
    } catch (error) {
      notify.bad({ pose: "failed", title: "Não foi possível apagar as músicas guardadas", description: String(error) });
    }
  },
}));
