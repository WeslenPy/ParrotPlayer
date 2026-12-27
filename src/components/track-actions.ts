import {
  Download,
  ExternalLink,
  Heart,
  ListEnd,
  ListStart,
  ListX,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { openExternal } from "@/lib/backend";
import { trackPage } from "@/lib/providers";
import type { Playlist, Track } from "@/lib/types";
import { useCollection } from "@/stores/collection";
import { useLibrary } from "@/stores/library";
import { usePlayer } from "@/stores/player";

export interface TrackAction {
  icon: LucideIcon;
  label: string;
  run: () => void;
  destructive?: boolean;
}

export function addToPlaylist(playlist: Playlist, track: Track) {
  const added = useCollection.getState().addToPlaylist(playlist.id, track);
  toast(added ? `Adicionada a “${playlist.name}”` : `Já está em “${playlist.name}”`);
}

/** Options of a track, in groups, for the menu and for the compact sheet. */
export function useTrackActions(track: Track, playlistId?: string) {
  const favorite = useCollection((s) => s.favorites.some((f) => f.id === track.id));
  const downloaded = useLibrary((s) => track.id in s.downloadsById);
  const downloading = useLibrary((s) => track.id in s.progress);
  const { toggleFavorite, removeFromPlaylist } = useCollection.getState();
  const { download, removeDownload } = useLibrary.getState();
  const { playNext, enqueue } = usePlayer.getState();
  const page = trackPage(track);

  const queue: TrackAction[] = [
    { icon: ListStart, label: "Tocar a seguir", run: () => playNext(track) },
    { icon: ListEnd, label: "Adicionar à fila", run: () => enqueue(track) },
  ];
  const collection: TrackAction[] = [
    {
      icon: Heart,
      label: favorite ? "Remover das favoritas" : "Favoritar",
      run: () => toggleFavorite(track),
    },
  ];
  if (playlistId) {
    collection.push({
      icon: ListX,
      label: "Remover desta playlist",
      run: () => removeFromPlaylist(playlistId, track.id),
    });
  }
  const file: TrackAction[] = [];
  if (track.downloadable && !downloaded && !downloading) {
    file.push({
      icon: Download,
      label: "Baixar para ouvir offline",
      run: () => void download(track),
    });
  }
  if (page) {
    file.push({ icon: ExternalLink, label: `Abrir no ${page.label}`, run: () => openExternal(page.url) });
  }
  if (downloaded) {
    file.push({
      icon: Trash2,
      label: "Apagar download",
      run: () => void removeDownload(track),
      destructive: true,
    });
  }
  return { queue, collection, file };
}
