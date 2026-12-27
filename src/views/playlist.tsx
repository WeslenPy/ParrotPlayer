import { ListMusic, Pencil, Trash2 } from "lucide-react";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { Button } from "@/components/ui/button";
import { countTracks } from "@/lib/format";
import { useCollection } from "@/stores/collection";
import { openPlaylistDialog } from "@/stores/ui";

export function PlaylistView({ id }: { id: string }) {
  const playlist = useCollection((s) => s.playlists.find((p) => p.id === id));
  if (!playlist) return null;
  const { name, tracks } = playlist;
  return (
    <CollectionPage
      name="playlist"
      kind="Playlist"
      title={name}
      subtitle={countTracks(tracks.length)}
      tracks={tracks}
      playlistId={id}
      actions={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Renomear playlist"
            onClick={() => openPlaylistDialog({ mode: "rename", playlist })}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Excluir playlist"
            onClick={() => openPlaylistDialog({ mode: "delete", playlist })}
          >
            <Trash2 />
          </Button>
        </>
      }
      empty={
        <Message
          icon={ListMusic}
          title="Playlist vazia"
          description="No menu de qualquer faixa, use “Adicionar à playlist”."
        />
      }
    />
  );
}
