import { ChevronRight, Heart, ListMusic, Plus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ViewHeader } from "@/components/view-header";
import { Button } from "@/components/ui/button";
import { countTracks } from "@/lib/format";
import type { View } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCollection } from "@/stores/collection";
import { navigate, openPlaylistDialog } from "@/stores/ui";

function Entry(props: { view: View; icon: LucideIcon; name: string; count: number; accent?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => navigate(props.view)}
      className="flex h-16 w-full items-center gap-3 rounded-lg px-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring active:bg-muted"
    >
      <span
        className={cn(
          "grid size-11 shrink-0 place-items-center rounded-md",
          props.accent ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        <props.icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{props.name}</span>
        <span className="block text-xs text-muted-foreground">{countTracks(props.count)}</span>
      </span>
      <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Index of playlists for the compact layout, which has no sidebar. */
export function PlaylistsView() {
  const favorites = useCollection((s) => s.favorites.length);
  const playlists = useCollection((s) => s.playlists);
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
        <Entry view={{ name: "favorites" }} icon={Heart} name="Favoritas" count={favorites} accent />
        {playlists.map((p) => (
          <Entry
            key={p.id}
            view={{ name: "playlist", id: p.id }}
            icon={ListMusic}
            name={p.name}
            count={p.tracks.length}
          />
        ))}
      </div>
    </>
  );
}
