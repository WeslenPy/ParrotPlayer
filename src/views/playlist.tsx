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
  const { name, tracks, cover } = playlist;
  const edit = () => openPlaylistDialog({ mode: "edit", playlist });
  return (
    <CollectionPage
      name="playlist"
      kind="Playlist"
      title={name}
      subtitle={countTracks(tracks.length)}
      tracks={tracks}
      playlistId={id}
      cover={cover}
      onEditCover={edit}
      actions={
        <>
          <Button
            variant="ghost"
            size="icon"
            title="Editar nome e capa"
            aria-label="Editar nome e capa"
            onClick={edit}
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
