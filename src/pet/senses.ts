/**
 * Turns changes of the app into moments for the parrot to react to. Compares
 * plain states, so that no other part of the app needs to know about it.
 */
import type { Queue, Repeat } from "@/lib/queue";
import type { Playlist, View } from "@/lib/types";
import type { Moment } from "./habits";

/** Seconds. Smaller jumps are the ordinary progress of the clock. */
const SEEK_JUMP = 3;
/** Seconds from the end in which a stop is the end of the track. */
const NEAR_END = 2;

export interface PlayerView extends Queue {
  playing: boolean;
  loading: boolean;
  position: number;
  duration: number;
  repeat: Repeat;
  shuffled: boolean;
  muted: boolean;
  failures: number;
}

/**
 * Whether sound is coming out. Playing is not enough: a stream may take seconds
 * to begin, and only then does its clock move.
 */
export function hears(was: boolean, now: PlayerView, before: PlayerView): boolean {
  if (!now.playing || now.loading) return false;
  if (now.items[now.index]?.key !== before.items[before.index]?.key) return false;
  return was || (before.playing && !before.loading && now.position > before.position);
}

/** `heard` tells whether sound was coming out until now. */
export function sensePlayer(now: PlayerView, before: PlayerView, heard: boolean): Moment | null {
  if (now.failures > before.failures) return { kind: "failed" };
  if (now.muted !== before.muted) return { kind: now.muted ? "mute" : "unmute" };
  if (now.shuffled && !before.shuffled) return { kind: "shuffle" };
  if (now.repeat !== before.repeat) {
    if (now.repeat === "off") return null;
    return { kind: now.repeat === "one" ? "repeat-one" : "repeat" };
  }

  if (now.items[now.index]?.key !== before.items[before.index]?.key) {
    // A new queue is announced by the music that starts.
    if (now.items !== before.items || before.index < 0) return null;
    const step = now.index - before.index;
    const wrapped = now.items.length > 2 && Math.abs(step) === now.items.length - 1;
    return step > 0 !== wrapped ? { kind: "next", facing: 1 } : { kind: "previous", facing: -1 };
  }
  const added = now.items.length - before.items.length;
  if (added) return { kind: added > 0 ? "enqueued" : "swept" };

  const ending = before.duration > 0 && before.position >= before.duration - NEAR_END;
  if (ending) {
    const finished = !now.playing && now.position === 0 && now.repeat === "off";
    return finished && before.position > 0 ? { kind: "finished" } : null;
  }
  if (heard && !now.playing) return { kind: "cut" };
  const jump = now.position - before.position;
  if (now.duration > 0 && Math.abs(jump) > SEEK_JUMP) {
    return { kind: "seek", facing: jump > 0 ? 1 : -1 };
  }
  return null;
}

export interface CollectionView {
  favorites: readonly unknown[];
  playlists: Playlist[];
}

export function senseCollection(now: CollectionView, before: CollectionView): Moment | null {
  const favorites = now.favorites.length - before.favorites.length;
  if (favorites) return { kind: favorites > 0 ? "favorite" : "unfavorite" };
  if (now.playlists === before.playlists) return null;
  const playlists = now.playlists.length - before.playlists.length;
  if (playlists) return { kind: playlists > 0 ? "playlist-created" : "playlist-deleted" };
  const count = (list: Playlist[]) => list.reduce((sum, p) => sum + p.tracks.length, 0);
  const added = count(now.playlists) > count(before.playlists);
  return { kind: added ? "playlist-added" : "playlist-changed" };
}

export interface LibraryView {
  tracks: readonly unknown[];
  downloads: readonly unknown[];
  downloadsById: Record<string, unknown>;
  progress: Record<string, number | null>;
}

export function senseLibrary(now: LibraryView, before: LibraryView): Moment | null {
  if (now.downloads.length > before.downloads.length) return { kind: "downloaded" };
  if (now.progress !== before.progress) {
    const gone = Object.keys(before.progress).filter((id) => !(id in now.progress));
    if (gone.some((id) => !(id in now.downloadsById))) return { kind: "download-failed" };
  }
  if (now.tracks.length > before.tracks.length) return { kind: "new-music" };
  return null;
}

export interface UiView {
  view: View;
  panel: string | null;
  queueOpen: boolean;
}

export function senseUi(now: UiView, before: UiView): Moment | null {
  const id = (view: View) => (view.name === "playlist" ? view.id : view.name);
  if (id(now.view) !== id(before.view)) {
    switch (now.view.name) {
      case "radio":
        return { kind: "view-radio" };
      case "favorites":
        return { kind: "view-favorites" };
      case "pet":
        return { kind: "greet", facing: 1 };
      case "settings":
        return { kind: "view-settings", facing: "center" };
      default:
        return { kind: "view", facing: "center" };
    }
  }
  if ((now.queueOpen && !before.queueOpen) || (now.panel && now.panel !== before.panel)) {
    return { kind: "peek", facing: 1 };
  }
  return null;
}
