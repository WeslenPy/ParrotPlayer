import { create } from "zustand";
import { arrange, merge } from "@/lib/order";
import type { Playlist, PlaylistCover, Track } from "@/lib/types";

/** Collections that every library has, before the playlists. */
export const FIXED = ["favorites", "library", "downloads"] as const;

interface CollectionState {
  favorites: Track[];
  playlists: Playlist[];
  /** Fixed collections and ids of playlists, as the user arranged them. */
  order: string[];
  toggleFavorite: (track: Track) => void;
  createPlaylist: (name: string, tracks?: Track[], cover?: PlaylistCover) => string;
  /** Without a cover it goes back to those of the tracks. */
  editPlaylist: (id: string, name: string, cover?: PlaylistCover) => void;
  deletePlaylist: (id: string) => void;
  /** Returns false when the track was already there. */
  addToPlaylist: (id: string, track: Track) => boolean;
  removeFromPlaylist: (id: string, trackId: string) => void;
  /** Takes the entries of one screen, which may not be all of them. */
  reorder: (shown: string[]) => void;
}

/** Everything in the library, in the order of the user. */
export const entriesOf = ({ playlists, order }: Pick<CollectionState, "playlists" | "order">) =>
  arrange([...FIXED, ...playlists.map((p) => p.id)], order, (id) => id);

export const useCollection = create<CollectionState>((set, get) => {
  const update = (id: string, change: (playlist: Playlist) => Playlist) =>
    set((s) => ({ playlists: s.playlists.map((p) => (p.id === id ? change(p) : p)) }));

  return {
    favorites: [],
    playlists: [],
    order: [],
    toggleFavorite: (track) =>
      set((s) => ({
        favorites: s.favorites.some((f) => f.id === track.id)
          ? s.favorites.filter((f) => f.id !== track.id)
          : [track, ...s.favorites],
      })),
    createPlaylist(name, tracks = [], cover) {
      const id = crypto.randomUUID();
      set((s) => ({ playlists: [...s.playlists, { id, name, tracks, cover }] }));
      return id;
    },
    editPlaylist: (id, name, cover) => update(id, (p) => ({ ...p, name, cover })),
    deletePlaylist: (id) => set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) })),
    addToPlaylist(id, track) {
      const playlist = get().playlists.find((p) => p.id === id);
      if (!playlist || playlist.tracks.some((t) => t.id === track.id)) return false;
      update(id, (p) => ({ ...p, tracks: [...p.tracks, track] }));
      return true;
    },
    removeFromPlaylist: (id, trackId) =>
      update(id, (p) => ({ ...p, tracks: p.tracks.filter((t) => t.id !== trackId) })),
    reorder: (shown) =>
      set((s) => {
        const order = merge(entriesOf(s), shown);
        // Menus and the start page list the playlists by themselves.
        return { order, playlists: arrange(s.playlists, order, (p) => p.id) };
      }),
  };
});
