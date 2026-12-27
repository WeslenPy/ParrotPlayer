import { useLibrary } from "@/stores/library";
import { fileUrl } from "./backend";
import type { Track } from "./types";

/** Prefers the cover on disk, which also works offline. */
export function coverUrl(track: Track): string | null {
  const path = track.coverPath ?? useLibrary.getState().downloadsById[track.id]?.coverPath;
  return path ? fileUrl(path) : (track.artwork ?? null);
}
