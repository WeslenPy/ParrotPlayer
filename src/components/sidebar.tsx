import type { ReactNode } from "react";
import { House, Plus, RadioTower } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CollectionArt } from "@/components/collection-art";
import { ParrotIcon } from "@/components/pet/parrot-icon";
import { HungerDot } from "@/components/pet/pet-button";
import { SortableList } from "@/components/sortable-list";
import { Button } from "@/components/ui/button";
import { countPending, countTracks } from "@/lib/format";
import type { PlaylistCover, Track, View } from "@/lib/types";
import { cn } from "@/lib/utils";
import { entriesOf, useCollection } from "@/stores/collection";
import { useLibrary } from "@/stores/library";
import { navigate, openPlaylistDialog, useUi } from "@/stores/ui";

const useActive = (target: View) =>
  useUi(
    ({ view }) =>
      view.name === target.name &&
      (view.name !== "playlist" || (target.name === "playlist" && view.id === target.id)),
  );

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-ring";

function NavItem(props: { view: View; icon: LucideIcon; label: string; badge?: ReactNode; onClick?: () => void }) {
  const active = useActive(props.view);
  return (
    <button
      type="button"
      title={props.label}
      aria-current={active ? "page" : undefined}
      onClick={() => {
        props.onClick?.();
        navigate(props.view);
      }}
      className={cn(
        "flex h-11 w-full items-center gap-4 rounded-md px-3 text-sm font-semibold transition-colors narrow:justify-center",
        focusRing,
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      <span className="relative shrink-0">
        <props.icon className={cn("size-6", active && "text-primary")} aria-hidden />
        {props.badge}
      </span>
      <span className="narrow:sr-only">{props.label}</span>
    </button>
  );
}

function Collection(props: { view: View; name: string; detail: string; tracks: Track[]; cover?: PlaylistCover }) {
  const active = useActive(props.view);
  return (
    <button
      type="button"
      title={props.name}
      aria-current={active ? "page" : undefined}
      onClick={() => navigate(props.view)}
      className={cn(
        "flex w-full items-center gap-3 rounded-md p-2 text-left transition-colors narrow:justify-center",
        focusRing,
        active ? "bg-secondary" : "hover:bg-foreground/10",
      )}
    >
      <CollectionArt name={props.view.name} tracks={props.tracks} cover={props.cover} className="size-12" />
      <span className="min-w-0 flex-1 narrow:sr-only">
        <span className="block truncate text-sm font-medium">{props.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{props.detail}</span>
      </span>
    </button>
  );
}

const Panel = (props: { className?: string; perch?: string; children: ReactNode }) => (
  <div data-perch={props.perch} className={cn("rounded-lg bg-card p-2", props.className)}>{props.children}</div>
);

/** Left column of the wide layout. */
export function Sidebar() {
  const playlists = useCollection((s) => s.playlists);
  const favorites = useCollection((s) => s.favorites);
  const downloads = useLibrary((s) => s.downloads);
  const pending = useLibrary((s) => s.pending.length);
  const local = useLibrary((s) => s.tracks);
  const order = useCollection((s) => s.order);
  const { reorder } = useCollection.getState();

  function entry(id: string) {
    switch (id) {
      case "favorites":
        return (
          <Collection
            view={{ name: id }}
            name="Favoritas"
            detail={countTracks(favorites.length)}
            tracks={favorites}
          />
        );
      case "library":
        return (
          <Collection
            view={{ name: id }}
            name="Músicas locais"
            detail={countTracks(local.length)}
            tracks={local}
          />
        );
      case "downloads":
        return (
          <Collection
            view={{ name: id }}
            name="Downloads"
            detail={[countTracks(downloads.length), pending && countPending(pending)].filter(Boolean).join(" · ")}
            tracks={downloads}
          />
        );
    }
    const playlist = playlists.find((p) => p.id === id)!;
    return (
      <Collection
        view={{ name: "playlist", id }}
        name={playlist.name}
        detail={`Playlist · ${countTracks(playlist.tracks.length)}`}
        tracks={playlist.tracks}
        cover={playlist.cover}
      />
    );
  }

  return (
    <nav aria-label="Principal" className="flex w-68 shrink-0 flex-col gap-2 narrow:w-20">
      <Panel>
        <NavItem
          view={{ name: "discover" }}
          icon={House}
          label="Descobrir"
          onClick={() => useUi.setState({ search: "" })}
        />
        <NavItem view={{ name: "radio" }} icon={RadioTower} label="Rádios" />
        <NavItem view={{ name: "pet" }} icon={ParrotIcon} label="Papagaio" badge={<HungerDot />} />
      </Panel>
      <Panel perch="library" className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-11 shrink-0 items-center justify-between px-3 narrow:justify-center">
          <h2 className="text-sm font-semibold narrow:sr-only">Sua biblioteca</h2>
          <Button
            variant="secondary"
            size="icon"
            title="Nova playlist"
            aria-label="Nova playlist"
            onClick={() => openPlaylistDialog({ mode: "create" })}
            className="rounded-full"
          >
            <Plus />
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto narrow:[scrollbar-width:none]">
          <SortableList ids={entriesOf({ playlists, order })} render={entry} onReorder={reorder} />
        </div>
      </Panel>
    </nav>
  );
}
