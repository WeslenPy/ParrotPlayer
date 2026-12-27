import { create } from "zustand";
import type { Playlist, Track } from "@/lib/types";

interface CollectionState {
  favorites: Track[];
  playlists: Playlist[];
  toggleFavorite: (track: Track) => void;
  createPlaylist: (name: string, tracks?: Track[]) => string;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  /** Returns false when the track was already there. */
  addToPlaylist: (id: string, track: Track) => boolean;
  removeFromPlaylist: (id: string, trackId: string) => void;
}

export const useCollection = create<CollectionState>((set, get) => {
  const update = (id: string, change: (playlist: Playlist) => Playlist) =>
    set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? change(p) : p)) }));

  return {
    favorites: [],
    playlists: [],
    toggleFavorite: (track) =>
      set((s) => ({
        favorites: s.favorites.some((f) => f.id === track.id)
          ? s.favorites.filter((f) => f.id !== track.id)
          : [track, ...s.favorites],
      })),
    createPlaylist(name, tracks = []) {
      const id = crypto.randomUUID();
      set((s) => ({ playlists: [...s.playlists, { id, name, tracks }] }));
      return id;
    },
    renamePlaylist: (id, name) => update(id, (p) => ({ ...p, name })),
    deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
    addToPlaylist(id, track) {
      const playlist = get().playlists.find((p) => p.id === id);
      if (!playlist || playlist.tracks.some((t) => t.id === track.id)) return false;
      update(id, (p) => ({ ...p, tracks: [...p.tracks, track] }));
      return true;
    },
    removeFromPlaylist: (id, trackId) =>
      update(id, (p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== trackId) })),
  };
});
