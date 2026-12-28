import { toast } from "sonner";
import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { LibrarySnapshot } from "@/lib/backend";
import { isAndroid, isNative } from "@/lib/platform";
import type { DownloadedTrack, Track } from "@/lib/types";
import { usePreferences } from "./preferences";

interface LibraryState {
  ready: boolean;
  folders: string[];
  /** Everything in the folders, hidden or not. */
  found: Track[];
  /** What the library shows. */
  tracks: Track[];
  /** Ids of what the user took out of it. The files stay where they are. */
  hidden: string[];
  scanning: boolean;
  downloads: DownloadedTrack[];
  downloadsById: Record<string, DownloadedTrack>;
  /** Running downloads, from 0 to 1; null while the size is unknown. */
  progress: Record<string, number | null>;
  init: () => Promise<void>;
  rescan: () => Promise<void>;
  addMusic: () => Promise<void>;
  removeFolder: (folder: string) => Promise<void>;
  hide: (ids: string[]) => void;
  unhide: (ids: string[]) => void;
  download: (track: Track) => Promise<void>;
  cancelDownload: (track: Track) => void;
  removeDownload: (track: Track) => Promise<void>;
}

const withDownloads = (downloads: DownloadedTrack[]) => ({
  downloads,
  downloadsById: Object.fromEntries(downloads.map((d) => [d.id, d])),
});

const withHidden = (found: Track[], hidden: string[]) => {
  const out = new Set(hidden);
  return { found, hidden, tracks: out.size ? found.filter((t) => !out.has(t.id)) : found };
};

/** Brings back what was hidden in previous sessions. */
export const restoreHidden = (hidden: string[]) =>
  useLibrary.setState((s) => withHidden(s.found, hidden));

export const useLibrary = create<LibraryState>((set, get) => {
  async function scan(action: () => Promise<LibrarySnapshot | null>) {
    if (!isNative) {
      toast.info("Pastas locais só funcionam no aplicativo");
      return;
    }
    if (get().scanning) return;
    set({ scanning: true });
    try {
      const snapshot = await action();
      if (snapshot) set((s) => ({ ...snapshot, ...withHidden(snapshot.tracks, s.hidden) }));
    } catch (error) {
      toast.error("Não foi possível ler a biblioteca", { description: String(error) });
    } finally {
      set({ scanning: false });
    }
  }

  function clearProgress(id: string) {
    set((s) => {
      const { [id]: _, ...progress } = s.progress;
      return { progress };
    });
  }

  return {
    ready: false,
    folders: [],
    found: [],
    tracks: [],
    hidden: [],
    scanning: false,
    downloads: [],
    downloadsById: {},
    progress: {},

    async init() {
      if (!isNative) return;
      await backend.onDownloadProgress(({ id, received, total }) =>
        set((s) =>
          id in s.progress
            ? { progress: { ...s.progress, [id]: total ? received / total : null } }
            : s,
        ),
      );
      const [snapshot, downloads] = await Promise.all([
        backend.getLibrary(),
        backend.listDownloads(),
      ]);
      set((s) => ({
        ...snapshot,
        ...withHidden(snapshot.tracks, s.hidden),
        ...withDownloads(downloads),
      }));
      // Pick up files that changed while the app was closed.
      if (snapshot.ready && usePreferences.getState().rescanOnStart) void get().rescan();
    },

    rescan: () => scan(backend.rescanLibrary),
    addMusic: () =>
      scan(async () => {
        const snapshot = await backend.addMusic();
        // Android stops asking after two refusals; only the settings help then.
        if (!snapshot && isAndroid) {
          toast.error("Sem acesso às músicas do aparelho", {
            action: { label: "Configurações", onClick: () => void backend.openAppSettings() },
          });
        }
        return snapshot;
      }),
    removeFolder: (folder) => scan(() => backend.removeFolder(folder)),

    hide: (ids) => set((s) => withHidden(s.found, [...new Set([...s.hidden, ...ids])])),
    unhide(ids) {
      const back = new Set(ids);
      set((s) => withHidden(s.found, s.hidden.filter((id) => !back.has(id))));
    },

    async download(track) {
      if (!isNative) {
        toast.info("Downloads só funcionam no aplicativo");
        return;
      }
      if (track.id in get().progress || get().downloadsById[track.id]) return;
      set((s) => ({ progress: { ...s.progress, [track.id]: null } }));
      try {
        const saved = await backend.downloadTrack(track.id);
        set((s) => withDownloads([saved, ...s.downloads.filter((d) => d.id !== saved.id)]));
        toast.success("Disponível offline", { description: track.title });
      } catch (error) {
        toast.error(`Download de “${track.title}” não concluído`, { description: String(error) });
      } finally {
        clearProgress(track.id);
      }
    },

    cancelDownload(track) {
      void backend.cancelDownload(track.id);
    },

    async removeDownload(track) {
      try {
        await backend.removeDownload(track.id);
        set((s) => withDownloads(s.downloads.filter((d) => d.id !== track.id)));
      } catch (error) {
        toast.error("Não foi possível apagar o download", { description: String(error) });
      }
    },
  };
});
