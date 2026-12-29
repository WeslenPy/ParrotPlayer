import { ChevronRight, Plus } from "lucide-react";
import { CollectionArt } from "@/components/collection-art";
import { SortableList } from "@/components/sortable-list";
import { ViewHeader } from "@/components/view-header";
import { Button } from "@/components/ui/button";
import { countTracks } from "@/lib/format";
import type { PlaylistCover, Track, View } from "@/lib/types";
import { entriesOf, useCollection } from "@/stores/collection";
import { navigate, openPlaylistDialog } from "@/stores/ui";

function Entry(props: { view: View; name: string; tracks: Track[]; cover?: PlaylistCover }) {
  return (
    <button
      type="button"
      onClick={() => navigate(props.view)}
      className="flex h-16 w-full items-center gap-3 rounded-lg px-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
    >
      <CollectionArt name={props.view.name} tracks={props.tracks} cover={props.cover} className="size-12" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{props.name}</span>
        <span className="block text-xs text-muted-foreground">{countTracks(props.tracks.length)}</span>
      </span>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Index of playlists for the compact layout, which has no sidebar. */
export function PlaylistsView() {
  const favorites = useCollection((s) => s.favorites);
  const playlists = useCollection((s) => s.playlists);
  const order = useCollection((s) => s.order);
  const { reorder } = useCollection.getState();
  return (
    <>
      <ViewHeader
        title="Playlists"
        actions={
          <Button onClick={() => openPlaylistDialog({ mode: "create" })}>
            <Plus /> Nova
          </Button>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <SortableList
          ids={entriesOf({ playlists, order }).filter((id) => id !== "library" && id !== "downloads")}
          onReorder={reorder}
          render={(id) => {
            const playlist = playlists.find((p) => p.id === id);
            if (!playlist) return <Entry view={{ name: "favorites" }} name="Favoritas" tracks={favorites} />;
            const { name, tracks, cover } = playlist;
            return <Entry view={{ name: "playlist", id }} name={name} tracks={tracks} cover={cover} />;
          }}
        />
      </div>
    </>
  );
}
