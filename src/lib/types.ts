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
  downloadable?: boolean;
  permalink?: string | null;
}

export interface DownloadedTrack extends Track {
  path: string;
  size: number;
}

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
}

export type View =
  | { name: "discover" | "radio" | "library" | "downloads" | "favorites" | "playlists" | "settings" | "pet" }
  | { name: "playlist"; id: string };
