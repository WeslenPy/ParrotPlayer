import { create } from "zustand";
import type { Provider } from "@/lib/providers";
import type { Playlist, Track, View } from "@/lib/types";
import { hasResolver } from "@/lib/platform";
import { usePreferences } from "./preferences";

type PlaylistDialog =
  | { mode: "create"; track?: Track }
  | { mode: "rename" | "delete"; playlist: Playlist };

/** Choosing several tracks of the library at once. */
export interface LibrarySelection {
  /** Everything, only what does not look like music, or what is hidden. */
  show: "all" | "suspects" | "hidden";
  ids: Set<string>;
}

interface UiState {
  view: View;
  /** Site shown in Descobrir. */
  provider: Provider;
  /** Text searched in Descobrir. */
  search: string;
  /** Right column of the wide layout. */
  panel: "playing" | "queue" | null;
  /** Queue of the compact layout. */
  queueOpen: boolean;
  /** Full-screen player of the compact layout. */
  playerOpen: boolean;
  /** Track options of the compact layout. */
  trackSheet: { track: Track; playlistId?: string } | null;
  playlistDialog: PlaylistDialog | null;
  librarySelection: LibrarySelection | null;
  /** The parrot is busy inside a screen, so it does not walk over the app. */
  petAway: boolean;
}

export const useUi = create<UiState>(() => ({
  view: { name: "discover" },
  provider: hasResolver ? usePreferences.getState().provider : "audius",
  search: "",
  panel: window.innerWidth >= 1100 ? "playing" : null,
  queueOpen: false,
  playerOpen: false,
  trackSheet: null,
  playlistDialog: null,
  librarySelection: null,
  petAway: false,
}));

export const navigate = (view: View) => useUi.setState({ view });
export const openPlaylistDialog = (playlistDialog: PlaylistDialog) =>
  useUi.setState({ playlistDialog, trackSheet: null });

/** Undoes the most recent layer. Returns false when already at the start. */
export function goBack(): boolean {
  const { view, queueOpen, playerOpen, trackSheet, playlistDialog, librarySelection } = useUi.getState();
  if (playlistDialog) useUi.setState({ playlistDialog: null });
  else if (trackSheet) useUi.setState({ trackSheet: null });
  else if (queueOpen) useUi.setState({ queueOpen: false });
  else if (playerOpen) useUi.setState({ playerOpen: false });
  else if (librarySelection) useUi.setState({ librarySelection: null });
  else if (view.name === "playlist" || view.name === "favorites") navigate({ name: "playlists" });
  else if (view.name !== "discover") navigate({ name: "discover" });
  else return false;
  return true;
}
