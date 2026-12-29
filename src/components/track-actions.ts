import {
  Download,
  ExternalLink,
  EyeOff,
  Heart,
  ListEnd,
  ListStart,
  ListX,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { openExternal } from "@/lib/backend";
import { countTracks } from "@/lib/format";
import { notify } from "@/lib/notify";
import { canDownload, trackPage } from "@/lib/providers";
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
  notify[added ? "good" : "info"]({
    pose: added ? "playlist-added" : "view",
    title: added ? `Guardada em “${playlist.name}”` : `Já está em “${playlist.name}”`,
    description: track.title,
    track,
  });
}

/** Takes tracks out of the library, not off the disk, and offers to undo it. */
export function hideFromLibrary(tracks: Track[]) {
  const ids = tracks.map((t) => t.id);
  useLibrary.getState().hide(ids);
  notify.info({
    pose: "swept",
    title: tracks.length === 1 ? "Ocultada da biblioteca" : `${countTracks(tracks.length)} fora da biblioteca`,
    description: tracks.length === 1 ? tracks[0].title : "Os arquivos continuam no aparelho.",
    action: { label: "Desfazer", onClick: () => useLibrary.getState().unhide(ids) },
  });
}

/** Options of a track, in groups, for the menu and for the compact sheet. */
export function useTrackActions(track: Track, playlistId?: string) {
  const favorite = useCollection((s) => s.favorites.some((f) => f.id === track.id));
  const downloaded = useLibrary((s) => track.id in s.downloadsById);
  const hideable = useLibrary((s) => track.source === "local" && !s.hidden.includes(track.id));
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
  if (canDownload(track) && !downloaded && !downloading) {
    file.push({
      icon: Download,
      label: "Baixar para ouvir offline",
      run: () => void download(track),
    });
  }
  if (page) {
    file.push({ icon: ExternalLink, label: `Abrir no ${page.label}`, run: () => openExternal(page.url) });
  }
  if (hideable) {
    file.push({
      icon: EyeOff,
      label: "Ocultar da biblioteca",
      run: () => hideFromLibrary([track]),
      destructive: true,
    });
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
