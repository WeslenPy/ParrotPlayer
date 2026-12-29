import { Channel, convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { isAndroid, isNative } from "./platform";
import type { DownloadedTrack, ResolvedSource, Track } from "./types";

export interface LibrarySnapshot {
  /** Whether there is somewhere to read music from. */
  ready: boolean;
  /** Always empty on Android, which indexes the music by itself. */
  folders: string[];
  tracks: Track[];
}

export type UpdateInterval = "never" | "sixHours" | "daily" | "weekly";

/** Where to play a remote track from. */
interface Stream {
  url: string;
  hls: boolean;
  tags: string;
}

/** Where online music may be kept on Android. */
export type Networks = "any" | "wifi" | "mobile";

/** Audio kept after being streamed. */
export interface CachedTrack {
  id: string;
  path: string;
  size: number;
}

/** Settings the backend depends on. */
export interface Settings {
  downloadDir: string;
  /** False while the default folder is in use. */
  customDownloadDir: boolean;
  ytdlpUpdates: UpdateInterval;
}

/** The version of the app and what is being done about a newer one. */
export interface AppUpdate {
  current: string;
  /** Whether new versions are downloaded without being asked. */
  automatic: boolean;
  phase: { kind: "idle" | "checking" } | { kind: "downloading" | "ready"; version: string };
}

const STATE_KEY = "parrotplayer.state";

export const backend = {
  getLibrary: () => invoke<LibrarySnapshot>("get_library"),
  rescanLibrary: () => invoke<LibrarySnapshot>("rescan_library"),
  /** Folder picker on desktop, permission request on Android. */
  async addMusic(): Promise<LibrarySnapshot | null> {
    if (!isAndroid) return invoke("add_folder");
    const { granted } = await invoke<{ granted: boolean }>("plugin:player|request_audio");
    return granted ? backend.rescanLibrary() : null;
  },
  openAppSettings: () => invoke<void>("plugin:player|settings"),
  /** Leaves the app without ending it, as the home button does. */
  moveToBackground: () => invoke<void>("plugin:player|background"),
  removeFolder: (folder: string) => invoke<LibrarySnapshot>("remove_folder", { folder }),

  listDownloads: () => invoke<DownloadedTrack[]>("list_downloads"),
  downloadTrack: (track: Track) =>
    invoke<DownloadedTrack>("download_track", { id: track.id, details: track }),
  cancelDownload: (id: string) => invoke<void>("cancel_download", { id }),
  removeDownload: (id: string) => invoke<void>("remove_download", { id }),
  onDownloadProgress: (
    handler: (p: { id: string; received: number; total: number | null }) => void,
  ) =>
    listen<{ id: string; received: number; total: number | null }>("download-progress", (e) =>
      handler(e.payload),
    ),

  listCached: () => invoke<CachedTrack[]>("list_cached"),
  cacheTrack: ({ id, duration }: Track, networks: Networks) =>
    invoke<CachedTrack>("cache_track", { id, duration, networks }),
  uncacheTrack: (id: string) => invoke<void>("uncache_track", { id }),
  /** Returns what could not be deleted. */
  clearCache: () => invoke<CachedTrack[]>("clear_cache"),

  searchProvider: (provider: ResolvedSource, query: string) =>
    invoke<Track[]>("search_provider", { provider, query }),
  /** `fresh` ignores an address found earlier, which may have expired. */
  resolveStream: (id: string, fresh = false) =>
    new Promise<Stream>((resolve, reject) => {
      // Unlike the result of a command, this arrives with the screen off.
      const done = new Channel<{ Ok: Stream } | { Err: string }>((result) =>
        "Ok" in result ? resolve(result.Ok) : reject(result.Err),
      );
      invoke("resolve_stream", { id, fresh, done }).catch(reject);
    }),

  getSettings: () => invoke<Settings>("get_settings"),
  /** Folder picker; null when cancelled. */
  pickDownloadDir: () => invoke<Settings | null>("pick_download_dir"),
  resetDownloadDir: () => invoke<Settings>("reset_download_dir"),
  openDownloadDir: () => invoke<void>("open_download_dir"),
  setYtdlpUpdates: (interval: UpdateInterval) =>
    invoke<Settings>("set_ytdlp_updates", { interval }),

  getAppUpdate: () => invoke<AppUpdate>("get_app_update"),
  /** Also downloads what it finds. */
  checkAppUpdate: () => invoke<AppUpdate>("check_app_update"),
  /** Usually ends the app. Returns if the user gives up. */
  installAppUpdate: () => invoke<void>("install_app_update"),
  /** Why an installation that closed the app failed, only once. */
  takeUpdateFailure: () => invoke<string | null>("take_update_failure"),
  setAppUpdates: (automatic: boolean) => invoke<AppUpdate>("set_app_updates", { automatic }),
  onAppUpdate: (handler: (update: AppUpdate) => void) =>
    listen<AppUpdate>("app-update", (e) => handler(e.payload)),

  async loadState(): Promise<unknown> {
    if (isNative) return invoke("load_state");
    return JSON.parse(localStorage.getItem(STATE_KEY) ?? "null");
  },
  async saveState(state: unknown): Promise<void> {
    if (isNative) await invoke("save_state", { state });
    else localStorage.setItem(STATE_KEY, JSON.stringify(state));
  },
};

export const fileUrl = (path: string) => convertFileSrc(path);

export function openExternal(url: string) {
  if (isNative) void openUrl(url);
  else window.open(url, "_blank", "noopener");
}
