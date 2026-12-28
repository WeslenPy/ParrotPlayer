import { addPluginListener, invoke } from "@tauri-apps/api/core";
import type { Engine, EngineEvents, Media } from "./types";

interface NativeState {
  key: string;
  playing: boolean;
  loading: boolean;
  ended: boolean;
  failed: boolean;
  position: number;
  /** Zero while unknown and for live streams. */
  duration: number;
}

const call = (command: string, args?: Record<string, unknown>) =>
  invoke<void>(`plugin:player|${command}`, args).catch((error) =>
    console.error(`player ${command}:`, error?.message ?? error),
  );

function toNative({ key, track, source }: Media) {
  return {
    key,
    uri: "path" in source ? source.path : source.url,
    hls: "url" in source && !!source.hls,
    title: track.title,
    artist: track.artist,
    album: track.album ?? null,
    artwork: track.coverPath ?? track.artwork ?? null,
  };
}

/**
 * Drives the ExoPlayer service. Android suspends the webview in background, so
 * playback, the notification and the move to the next track are all native.
 */
export function createAndroidEngine(events: EngineEvents): Engine {
  /** Events about any other key are leftovers of a previous load. */
  let current: string | null = null;
  let last: NativeState | null = null;

  void addPluginListener<NativeState>("player", "state", (state) => {
    if (state.key !== current) return;
    const before = last;
    last = state;
    if (state.failed) return events.onError();
    if (state.duration && state.duration !== before?.duration) events.onDuration(state.duration);
    events.onPosition(state.position);
    if (state.loading !== before?.loading) events.onLoading(state.loading);
    if (state.playing && !before?.playing) events.onPlaying();
    if (!state.playing && before?.playing) events.onPaused();
    if (state.ended && !before?.ended) events.onEnded();
  });
  void addPluginListener<{ key: string }>("player", "advanced", ({ key }) => {
    if (current === null) return;
    current = key;
    last = null;
    events.onAdvanced(key);
  });
  void addPluginListener<{ direction: 1 | -1 }>("player", "skip", ({ direction }) =>
    events.onSkip(direction),
  );
  // The service may have outlived a previous interface.
  void call("stop");

  return {
    load(media, startAt) {
      current = media.key;
      last = null;
      void call("load", { media: toNative(media), startAt });
    },
    setNext: (media) => void call("next", { media: media && toNative(media) }),
    play: () => void call("play"),
    pause: () => void call("pause"),
    stop() {
      current = null;
      void call("stop");
    },
    seek: (position) => void call("seek", { position }),
    // Volume belongs to the hardware buttons.
    setVolume: () => {},
    setMuted: () => {},
  };
}
