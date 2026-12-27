import { Heart } from "lucide-react";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { countTracks } from "@/lib/format";
import { useCollection } from "@/stores/collection";

export function FavoritesView() {
  const favorites = useCollection((s) => s.favorites);
  return (
    <CollectionPage
      name="favorites"
      kind="Playlist"
      title="Favoritas"
      subtitle={favorites.length ? countTracks(favorites.length) : undefined}
      tracks={favorites}
      empty={
        <Message
          icon={Heart}
          title="Nenhuma favorita ainda"
          description="Use o coração ou o menu de uma faixa ou rádio para guardá-la aqui."
        />
      }
    />
  );
}
