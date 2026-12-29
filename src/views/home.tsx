import { CollectionArt } from "@/components/collection-art";
import { LostConnection, useLost } from "@/components/lost-connection";
import { Shelf } from "@/components/track-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRemote } from "@/hooks/use-remote";
import { trending } from "@/lib/audius";
import { searchStations } from "@/lib/radio";
import type { PlaylistCover, Track, View } from "@/lib/types";
import { useCollection } from "@/stores/collection";
import { useOnline } from "@/stores/online";
import { navigate } from "@/stores/ui";

const SHELF_GENRES = [
  { genre: "Electronic", title: "Eletrônica" },
  { genre: "Hip-Hop/Rap", title: "Hip-hop e rap" },
  { genre: "Lo-Fi", title: "Lo-fi" },
  { genre: "Rock", title: "Rock" },
];
const SHELF_SIZE = 20;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return "Boa noite";
  if (hour < 12) return "Bom dia";
  return hour < 18 ? "Boa tarde" : "Boa noite";
}

function Tile(props: { view: View; name: string; tracks?: Track[]; cover?: PlaylistCover }) {
  return (
    <button
      type="button"
      onClick={() => navigate(props.view)}
      className="flex h-14 items-center gap-3 overflow-hidden rounded-md bg-foreground/10 pr-3 text-left transition-colors outline-none hover:bg-foreground/20 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CollectionArt name={props.view.name} tracks={props.tracks} cover={props.cover} className="size-14 rounded-none" />
      <span className="line-clamp-2 text-sm leading-tight font-semibold">{props.name}</span>
    </button>
  );
}

function RemoteShelf(props: {
  title: string;
  cacheKey: string;
  fetcher: (signal: AbortSignal) => Promise<Track[]>;
  onShowAll: () => void;
}) {
  const { data, error, retrying, retry } = useRemote(props.cacheKey, props.fetcher);
  if (data && !data.length) return null;
  if (data) {
    return (
      <Shelf
        title={props.title}
        tracks={data.slice(0, SHELF_SIZE)}
        action={
          <Button
            variant="link"
            size="sm"
            aria-label={`Mostrar tudo: ${props.title}`}
            onClick={props.onShowAll}
            className="text-muted-foreground hover:text-foreground"
          >
            Mostrar tudo
          </Button>
        }
      />
    );
  }
  return (
    <section className="px-6" aria-busy={!error}>
      <h2 className="text-xl font-bold tracking-tight">{props.title}</h2>
      {error ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {error}{" "}
          <Button variant="link" size="sm" onClick={retry} disabled={retrying}>
            {retrying ? "Tentando…" : "Tentar de novo"}
          </Button>
        </p>
      ) : (
        <div className="mt-4 flex animate-in gap-6 overflow-hidden fill-mode-both fade-in delay-300">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="mb-13 size-38 shrink-0" />
          ))}
        </div>
      )}
    </section>
  );
}

/** What Descobrir shows on wide screens before anything is searched. */
export function Home({ showGenre }: { showGenre: (genre: string) => void }) {
  const online = useOnline((s) => s.online);
  const { lost, recover } = useLost(!online);
  const favorites = useCollection((s) => s.favorites);
  const playlists = useCollection((s) => s.playlists);
  return (
    <div className="space-y-8 pb-8">
      <section className="px-6">
        <h1 className="text-3xl font-bold tracking-tight">{greeting()}</h1>
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-2">
          <Tile view={{ name: "favorites" }} name="Favoritas" tracks={favorites} />
          <Tile view={{ name: "library" }} name="Músicas locais" />
          <Tile view={{ name: "downloads" }} name="Downloads" />
          <Tile view={{ name: "radio" }} name="Rádios" />
          {playlists.slice(0, 4).map((p) => (
            <Tile
              key={p.id}
              view={{ name: "playlist", id: p.id }}
              name={p.name}
              tracks={p.tracks}
              cover={p.cover}
            />
          ))}
        </div>
      </section>
      {!lost ? (
        <>
          <RemoteShelf
            title="Em alta na semana"
            cacheKey="trending:null"
            fetcher={(signal) => trending(null, signal)}
            onShowAll={() => showGenre("")}
          />
          <RemoteShelf
            title="Rádios mais ouvidas no Brasil"
            cacheKey="radio:BR|null|"
            fetcher={(signal) => searchStations({ name: "", country: "BR", tag: null }, signal)}
            onShowAll={() => navigate({ name: "radio" })}
          />
          {SHELF_GENRES.map(({ genre, title }) => (
            <RemoteShelf
              key={genre}
              title={title}
              cacheKey={`trending:${genre}`}
              fetcher={(signal) => trending(genre, signal)}
              onShowAll={() => showGenre(genre)}
            />
          ))}
        </>
      ) : (
        // The parrot itself finds out when the internet is back.
        <LostConnection checking={false} found={online} onCheck={() => {}} onDone={recover} />
      )}
    </div>
  );
}
