import { create } from "zustand";
import { streamUrl } from "@/lib/audius";
import { createAndroidEngine } from "@/engine/android";
import type { Media, Source } from "@/engine/types";
import { createWebEngine } from "@/engine/web";
import { backend } from "@/lib/backend";
import { notify } from "@/lib/notify";
import { hasResolver, isAndroid } from "@/lib/platform";
import { needsResolving } from "@/lib/providers";
import * as q from "@/lib/queue";
import type { Queue, Repeat } from "@/lib/queue";
import type { Track } from "@/lib/types";
import { useCache } from "./cache";
import { useLibrary } from "./library";
import { useOnline } from "./online";

const VOLUME_KEY = "parrotplayer.volume";
const POSITION_KEY = "parrotplayer.position";
const MAX_FAILURES = 3;
/** Some stations accept the connection and never send audio. */
const RADIO_TIMEOUT = 20_000;
/** Seconds played before a track is worth keeping on disk. */
const KEEP_AFTER = 30;
/** Skipping quickly through the queue must not start one lookup per track. */
const RESOLVE_DELAY = 200;

interface PlayerState extends Queue {
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeat: Repeat;
  shuffled: boolean;
  /** Tracks that did not play since the app opened. */
  failures: number;
  playList: (tracks: Track[], index: number) => void;
  playShuffled: (tracks: Track[]) => void;
  jumpTo: (index: number) => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  playNext: (track: Track) => void;
  enqueue: (track: Track) => void;
  removeFromQueue: (key: string) => void;
  clearUpcoming: () => void;
  /** `position` in seconds, when it is known better than by the last save. */
  restore: (saved: SavedPlayer, position?: number) => void;
}

export type SavedPlayer = Pick<PlayerState, "items" | "index" | "repeat" | "shuffled">;

/**
 * Prefers the copy on disk; null when the track needs a connection we lack.
 * "resolve" means that the backend must look up the address first.
 */
function resolveSource(track: Track): Source | "resolve" | null {
  if (track.source === "local") return track.path ? { path: track.path } : null;
  const saved = useLibrary.getState().downloadsById[track.id];
  if (saved) return { path: saved.path };
  const cached = useCache.getState().cached[track.id];
  if (cached) return { path: cached.path };
  if (!useOnline.getState().online) return null;
  if (needsResolving(track)) return hasResolver ? "resolve" : null;
  const url = track.source === "audius" ? streamUrl(track) : track.streamUrl;
  return url ? { url } : null;
}

function toMedia({ key, track }: q.QueueItem, source: Source): Media {
  const coverPath = track.coverPath ?? useLibrary.getState().downloadsById[track.id]?.coverPath;
  return { key, track: { ...track, coverPath }, source };
}

export const isPlayable = (track: Track) => resolveSource(track) !== null;

export const currentTrack = (s: Queue): Track | undefined => s.items[s.index]?.track;

export const usePlayer = create<PlayerState>((set, get) => {
  /** Queue entry currently assigned to the engine. */
  let loadedKey: string | null = null;
  /** Queue entry whose address is being looked up. */
  let pendingKey: string | null = null;
  /** Entry already given a second chance with a new address. */
  let retriedKey: string | null = null;
  /** Entry already considered for the cache. */
  let keptKey: string | null = null;
  let announced = "";
  let failuresInRow = 0;
  let radioTimer: ReturnType<typeof setTimeout> | undefined;

  const engine = (isAndroid ? createAndroidEngine : createWebEngine)({
    onPlaying() {
      failuresInRow = 0;
      clearTimeout(radioTimer);
      set({ playing: true, loading: false });
    },
    onPaused: () => set({ playing: false }),
    onLoading: (loading) => set({ loading }),
    onDuration: (duration) => set({ duration }),
    onPosition(position) {
      if (Math.floor(position / 2) !== Math.floor(get().position / 2)) savePosition(position);
      set({ position });
      keepPlayed(position);
    },
    onEnded: () => advance(true),
    onError: recover,
    onAdvanced(key) {
      const index = get().items.findIndex((item) => item.key === key);
      if (index < 0) return advance(true);
      announced = "";
      begin(index, 0);
      announceNext();
    },
    onSkip: (direction) => (direction === 1 ? get().next() : get().previous()),
  });

  function savePosition(position: number) {
    localStorage.setItem(POSITION_KEY, String(position));
  }

  /** Not at the start, so that what is skipped does not use data and space. */
  function keepPlayed(position: number) {
    const track = currentTrack(get());
    if (!track || !loadedKey || keptKey === loadedKey) return;
    if (position < Math.min(KEEP_AFTER, track.duration / 2)) return;
    keptKey = loadedKey;
    void useCache.getState().keep(track);
  }

  /** Bookkeeping for an entry that starts playing, whoever started it. */
  function begin(index: number, startAt: number) {
    const { key, track } = get().items[index];
    loadedKey = key;
    keptKey = null;
    clearTimeout(radioTimer);
    if (track.source === "radio") radioTimer = setTimeout(fail, RADIO_TIMEOUT);
    savePosition(startAt);
    set({ index, position: startAt, duration: track.duration });
  }

  function unload() {
    clearTimeout(radioTimer);
    loadedKey = null;
    pendingKey = null;
    engine.stop();
    set({ playing: false, loading: false });
  }

  function load(index: number, startAt = 0, fresh = false) {
    const item = get().items[index];
    if (!item) return;
    const source = resolveSource(item.track);
    if (!fresh) retriedKey = null;
    if (!source) {
      set({ index, position: startAt, duration: item.track.duration });
      set((s) => ({ failures: s.failures + 1 }));
      unload();
      notify.bad({
        pose: "offline",
        title: "Faixa indisponível offline",
        description: item.track.title,
        track: item.track,
      });
      return;
    }
    if (source === "resolve") {
      unload();
      pendingKey = item.key;
      savePosition(startAt);
      set({ index, position: startAt, duration: item.track.duration, loading: true });
      void resolve(item, fresh);
      return;
    }
    start(index, source, startAt);
  }

  function start(index: number, source: Source, startAt: number) {
    pendingKey = null;
    begin(index, startAt);
    set({ loading: true });
    engine.load(toMedia(get().items[index], source), startAt);
    announced = "";
    announceNext();
  }

  async function resolve({ key, track }: q.QueueItem, fresh: boolean) {
    try {
      // Android holds timers back while the screen is off.
      if (!document.hidden) await new Promise((done) => setTimeout(done, RESOLVE_DELAY));
      if (pendingKey !== key) return;
      const { tags, ...source } = await backend.resolveStream(track.id, fresh);
      if (pendingKey !== key) return;
      // YouTube only tells them here, not in the search.
      if (tags && !track.genre) {
        set((s) => ({
          items: s.items.map((item) =>
            item.key === key ? { ...item, track: { ...track, genre: tags } } : item,
          ),
        }));
      }
      // Meanwhile the queue may have been shuffled and the seek bar moved.
      const { items, position } = get();
      start(items.findIndex((item) => item.key === key), source, position);
    } catch (error) {
      if (pendingKey === key) fail(String(error));
    }
  }

  /**
   * Looked up addresses expire, and a kept file may be damaged or gone, so a
   * failure earns one try with a new source.
   */
  function recover() {
    const { items, index, position } = get();
    const item = items[index];
    const { cached, forget } = useCache.getState();
    const kept = !!item && item.track.id in cached;
    const again =
      item?.key === loadedKey &&
      loadedKey !== retriedKey &&
      (kept || item.track.source === "audius" || resolveSource(item.track) === "resolve");
    if (again) {
      if (kept) forget(item.track.id);
      retriedKey = loadedKey;
      load(index, position, true);
    } else {
      fail();
    }
  }

  /** Position that follows when the current track ends; -1 to stop. */
  function following(state: PlayerState) {
    return state.repeat === "one"
      ? state.index
      : q.step(state, 1, state.repeat === "all", isPlayable);
  }

  /** In background the native engine can only move on to what it already has. */
  async function resolveNext(item: q.QueueItem) {
    const after = loadedKey;
    try {
      const { tags: _, ...source } = await backend.resolveStream(item.track.id);
      if (announced === item.key && loadedKey === after) engine.setNext(toMedia(item, source));
    } catch {
      // Tried again, and reported, when its turn comes.
    }
  }

  function announceNext() {
    if (!loadedKey) return;
    const state = get();
    const item = state.items[following(state)];
    const source = item ? resolveSource(item.track) : null;
    if (source === "resolve") {
      if (announced === item.key) return;
      announced = item.key;
      engine.setNext(null);
      // A lookup takes seconds, so an early one avoids a gap between tracks.
      // The backend remembers it; a failure is reported if the track is played.
      if (item.key !== loadedKey || isAndroid) void resolveNext(item);
      return;
    }
    const media = source ? toMedia(item, source) : null;
    // The source changes when a download finishes or is deleted.
    const signature = `${loadedKey} ${media?.key} ${JSON.stringify(media?.source)}`;
    if (signature === announced) return;
    announced = signature;
    engine.setNext(media);
  }

  function advance(automatic: boolean) {
    const state = get();
    const index = automatic
      ? following(state)
      : q.step(state, 1, state.repeat === "all", isPlayable);
    if (index >= 0) load(index);
    else if (automatic) set({ playing: false, position: 0 });
  }

  function fail(reason?: string) {
    if (!loadedKey && !pendingKey) return;
    const track = currentTrack(get());
    failuresInRow++;
    set((s) => ({ failures: s.failures + 1 }));
    unload();
    const radio = track?.source === "radio";
    notify.bad({
      pose: radio ? "offline" : "failed",
      title: radio ? "Rádio fora do ar" : "Não foi possível tocar esta faixa",
      description: [track?.title, reason].filter(Boolean).join(": "),
      track,
    });
    // Move on, but do not race through a queue in which nothing plays.
    if (track?.source !== "radio" && failuresInRow < MAX_FAILURES && get().repeat !== "one") {
      advance(false);
    }
  }

  // Wait for the store to exist before observing it.
  queueMicrotask(() => {
    usePlayer.subscribe((now, before) => {
      if (
        now.items !== before.items ||
        now.index !== before.index ||
        now.repeat !== before.repeat
      ) {
        announceNext();
      }
    });
    useOnline.subscribe(announceNext);
    useLibrary.subscribe((now, before) => {
      if (now.downloadsById !== before.downloadsById) announceNext();
    });
    useCache.subscribe(announceNext);
  });

  const storedVolume = Number(localStorage.getItem(VOLUME_KEY) ?? "0.8");
  const volume = storedVolume >= 0 && storedVolume <= 1 ? storedVolume : 0.8;
  engine.setVolume(volume);

  return {
    items: [],
    index: -1,
    playing: false,
    loading: false,
    position: 0,
    duration: 0,
    volume,
    muted: false,
    repeat: "off",
    shuffled: false,
    failures: 0,

    playList(tracks, index) {
      if (!tracks[index]) return;
      const queue = q.createQueue(tracks, index);
      set(get().shuffled ? q.shuffle(queue) : queue);
      failuresInRow = 0;
      load(get().index);
    },

    playShuffled(tracks) {
      const playable = tracks.flatMap((track, index) => (isPlayable(track) ? [index] : []));
      if (!playable.length) return;
      set({ shuffled: true });
      get().playList(tracks, playable[Math.floor(Math.random() * playable.length)]);
    },

    jumpTo(index) {
      failuresInRow = 0;
      load(index);
    },

    toggle() {
      const { items, index, playing, loading, position } = get();
      const item = items[index];
      if (!item) return;
      const isRadio = item.track.source === "radio";
      if (pendingKey === item.key) {
        unload();
      } else if (loadedKey !== item.key) {
        failuresInRow = 0;
        load(index, isRadio ? 0 : position);
      } else if (playing || loading) {
        // Dropping a live stream makes the next play join it in real time.
        if (isRadio) unload();
        else engine.pause();
        set({ loading: false });
      } else {
        engine.play();
      }
    },

    next: () => advance(false),

    previous() {
      const state = get();
      const isRadio = currentTrack(state)?.source === "radio";
      const index = q.step(state, -1, state.repeat === "all", isPlayable);
      if (index < 0 || (!isRadio && state.position > 3)) state.seek(0);
      else load(index);
    },

    seek(seconds) {
      if (currentTrack(get())?.source === "radio") return;
      if (loadedKey) engine.seek(seconds);
      set({ position: seconds });
    },

    setVolume(volume) {
      engine.setVolume(volume);
      engine.setMuted(false);
      localStorage.setItem(VOLUME_KEY, String(volume));
      set({ volume, muted: false });
    },

    toggleMute() {
      const muted = !get().muted;
      engine.setMuted(muted);
      set({ muted });
    },

    cycleRepeat: () =>
      set((s) => ({ repeat: s.repeat === "off" ? "all" : s.repeat === "all" ? "one" : "off" })),

    toggleShuffle: () =>
      set((s) => ({ shuffled: !s.shuffled, ...(s.shuffled ? q.unshuffle(s) : q.shuffle(s)) })),

    playNext(track) {
      if (get().items.length) set((s) => q.insertNext(s, track));
      else get().playList([track], 0);
    },

    enqueue(track) {
      if (get().items.length) set((s) => q.append(s, track));
      else get().playList([track], 0);
    },

    removeFromQueue: (key) => set((s) => q.removeItem(s, key)),

    clearUpcoming: () => set((s) => ({ items: s.items.slice(0, s.index + 1) })),

    restore(saved, at) {
      const track = currentTrack(saved);
      const position = at ?? (Number(localStorage.getItem(POSITION_KEY)) || 0);
      set({
        ...saved,
        duration: track?.duration ?? 0,
        position: track && track.source !== "radio" ? position : 0,
      });
    },
  };
});
