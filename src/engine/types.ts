import type { Track } from "@/lib/types";

/** Audio on disk or on the network. */
export type Source = { path: string } | { url: string; hls?: boolean };

export interface Media {
  /** Key of the queue entry. */
  key: string;
  track: Track;
  source: Source;
}

export interface EngineEvents {
  onPlaying: () => void;
  onPaused: () => void;
  onLoading: (loading: boolean) => void;
  onPosition: (seconds: number) => void;
  onDuration: (seconds: number) => void;
  onEnded: () => void;
  onError: () => void;
  /** The engine moved on to the media given to `setNext` by itself. */
  onAdvanced: (key: string) => void;
  /** Next or previous was pressed outside the app. */
  onSkip: (direction: 1 | -1) => void;
}

export interface Engine {
  /** Starts playing, replacing whatever was loaded. */
  load: (media: Media, startAt: number) => void;
  /** Announces what follows, for engines that advance without the interface. */
  setNext: (media: Media | null) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  setMuted: (muted: boolean) => void;
}
