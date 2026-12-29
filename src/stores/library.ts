import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { LibrarySnapshot } from "@/lib/backend";
import { notify, notifyDelivered, notifyDownloading } from "@/lib/notify";
import { isAndroid, isNative } from "@/lib/platform";
import type { DownloadedTrack, PendingDownload, Track } from "@/lib/types";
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
  /** Downloads that did not finish: running, interrupted or failed. */
  pending: PendingDownload[];
  /** Running downloads, from 0 to 1; null while the size is unknown. */
  progress: Record<string, number | null>;
  init: () => Promise<void>;
  rescan: () => Promise<void>;
  addMusic: () => Promise<void>;
  removeFolder: (folder: string) => Promise<void>;
  hide: (ids: string[]) => void;
  unhide: (ids: string[]) => void;
  download: (track: Track) => Promise<void>;
  /** Stops a download, or gives up on one that failed. */
  cancelDownload: (track: Track) => void;
  removeDownload: (track: Track) => Promise<void>;
}

const withDownloads = (downloads: DownloadedTrack[]) => ({
  downloads,
  downloadsById: Object.fromEntries(downloads.map((d) => [d.id, d])),
});

const withoutPending = (pending: PendingDownload[], id: string) =>
  pending.filter((p) => p.track.id !== id);

const withHidden = (found: Track[], hidden: string[]) => {
  const out = new Set(hidden);
  return { found, hidden, tracks: out.size ? found.filter((t) => !out.has(t.id)) : found };
};

/** Brings back what was hidden in previous sessions. */
export const restoreHidden = (hidden: string[]) =>
  useLibrary.setState((s) => withHidden(s.found, hidden));

/** Brings back the downloads that previous sessions did not finish. */
export const restorePending = (pending: PendingDownload[]) =>
  useLibrary.setState((s) => {
    const started = new Set(s.pending.map((p) => p.track.id));
    return { pending: [...pending.filter((p) => !started.has(p.track.id)), ...s.pending] };
  });

/**
 * Continues what was running when the app closed. What failed waits for the user.
 * Must run after the finished downloads are known.
 */
export function resumeDownloads() {
  const { pending, downloadsById, download } = useLibrary.getState();
  // Closed between saving the track and saving this list.
  const missing = pending.filter((p) => !(p.track.id in downloadsById));
  if (missing.length < pending.length) useLibrary.setState({ pending: missing });
  if (!navigator.onLine) return;
  for (const { track, error } of missing) if (!error) void download(track);
}

export const useLibrary = create<LibraryState>((set, get) => {
  async function scan(action: () => Promise<LibrarySnapshot | null>) {
    if (!isNative) {
      notify.info({ pose: "view-settings", title: "Pastas locais só funcionam no aplicativo" });
      return;
    }
    if (get().scanning) return;
    set({ scanning: true });
    try {
      const snapshot = await action();
      if (snapshot) set((s) => ({ ...snapshot, ...withHidden(snapshot.tracks, s.hidden) }));
    } catch (error) {
      notify.bad({ pose: "failed", title: "Não foi possível ler a biblioteca", description: String(error) });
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
    pending: [],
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
          notify.bad({
            pose: "beg",
            title: "Sem acesso às músicas do aparelho",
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
        notify.info({ pose: "view-settings", title: "Downloads só funcionam no aplicativo" });
        return;
      }
      if (track.id in get().progress || get().downloadsById[track.id]) return;
      set((s) => ({
        progress: { ...s.progress, [track.id]: null },
        // A new attempt keeps its place in the list.
        pending: s.pending.some((p) => p.track.id === track.id)
          ? s.pending.map((p) => (p.track.id === track.id ? { track } : p))
          : [...s.pending, { track }],
      }));
      notifyDownloading();
      try {
        const saved = await backend.downloadTrack(track);
        set((s) => ({
          ...withDownloads([saved, ...s.downloads.filter((d) => d.id !== saved.id)]),
          pending: withoutPending(s.pending, track.id),
        }));
        notifyDelivered(saved);
      } catch (error) {
        // Cancelled by the user, who does not need to be told.
        if (!get().pending.some((p) => p.track.id === track.id)) return;
        set((s) => ({
          pending: s.pending.map((p) =>
            p.track.id === track.id ? { track, error: String(error) } : p,
          ),
        }));
        notify.bad({
          pose: "download-failed",
          title: "Download não concluído",
          description: `${track.title}: ${String(error)}`,
          action: { label: "Tentar", onClick: () => void get().download(track) },
        });
      } finally {
        clearProgress(track.id);
      }
    },

    cancelDownload(track) {
      const running = track.id in get().progress;
      set((s) => ({ pending: withoutPending(s.pending, track.id) }));
      if (running) void backend.cancelDownload(track.id);
    },

    async removeDownload(track) {
      try {
        await backend.removeDownload(track.id);
        set((s) => withDownloads(s.downloads.filter((d) => d.id !== track.id)));
      } catch (error) {
        notify.bad({ pose: "failed", title: "Não foi possível apagar o download", description: String(error) });
      }
    },
  };
});
