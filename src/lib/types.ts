/** Sites whose audio address yt-dlp looks up when a track plays. */
export type ResolvedSource = "youtube" | "ytmusic" | "soundcloud";

export type Source = "local" | "audius" | "radio" | ResolvedSource;

export interface Track {
  /** Source and key, as in `audius:…`; unique across sources. */
  id: string;
  source: Source;
  title: string;
  artist: string;
  album?: string | null;
  /** Genre and tags in the words of the source, separated by commas. */
  genre?: string | null;
  /** Seconds. Zero for live radio. */
  duration: number;
  /** Remote cover. */
  artwork?: string | null;
  /** Cover on disk. */
  coverPath?: string | null;
  /** Audio file on disk. */
  path?: string | null;
  /** Radio stream address. */
  streamUrl?: string;
  permalink?: string | null;
}

export interface DownloadedTrack extends Track {
  path: string;
  size: number;
}

/** Asked for and not on disk yet. */
export interface PendingDownload {
  track: Track;
  /** Why the last attempt failed. */
  error?: string;
}

/** Chosen by the user: a small picture, as a data URL, or a drawing of the parrot. */
export type PlaylistCover =
  | { kind: "image"; url: string }
  | { kind: "drawing"; tone: string; figure: string };

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
  /** Made of the covers of the tracks when missing. */
  cover?: PlaylistCover;
}

export type View =
  | { name: "discover" | "radio" | "library" | "downloads" | "favorites" | "playlists" | "settings" | "pet" }
  | { name: "playlist"; id: string };
