import type { ReactNode } from "react";
import { Pause, Play, Shuffle } from "lucide-react";
import { CollectionArt, collectionTone } from "@/components/collection-art";
import { PlayActions } from "@/components/play-actions";
import { TrackList } from "@/components/track-list";
import type { Selection } from "@/components/track-list";
import { Button } from "@/components/ui/button";
import { ViewHeader } from "@/components/view-header";
import { useCompact } from "@/hooks/use-compact";
import { coverUrl } from "@/lib/cover";
import type { Track, View } from "@/lib/types";
import { cn } from "@/lib/utils";
import { currentTrack, isPlayable, usePlayer } from "@/stores/player";

interface CollectionPageProps {
  name: View["name"];
  /** Small text over the title. */
  kind: string;
  title: string;
  subtitle?: string;
  tracks: Track[];
  playlistId?: string;
  search?: ReactNode;
  actions?: ReactNode;
  toolbar?: ReactNode;
  /** Between the header and the tracks, scrolling with them. */
  before?: ReactNode;
  /** Shown when there are no tracks. */
  empty: ReactNode;
  /** Sliding a track to the left offers this. */
  onRemove?: (track: Track) => void;
  /** Set while choosing several tracks. */
  selection?: Selection;
}

function BigPlayButton({ tracks }: { tracks: Track[] }) {
  const playing = usePlayer((s) => {
    const id = s.playing && currentTrack(s)?.id;
    return Boolean(id) && tracks.some((t) => t.id === id);
  });
  const { toggle, playList } = usePlayer.getState();
  return (
    <Button
      aria-label={playing ? "Pausar" : "Tocar tudo"}
      disabled={!tracks.length}
      onClick={() =>
        playing ? toggle() : playList(tracks, Math.max(0, tracks.findIndex(isPlayable)))
      }
      className="size-14 rounded-full shadow-lg shadow-black/15 dark:shadow-black/40 hover:scale-105 hover:bg-primary [&_svg]:size-6"
    >
      {playing ? (
        <Pause className="fill-current" />
      ) : (
        <Play className="translate-x-px fill-current" />
      )}
    </Button>
  );
}

function Hero(props: CollectionPageProps) {
  const { tracks } = props;
  const backdrop = props.name === "playlist" ? tracks.map(coverUrl).find(Boolean) : null;
  return (
    <header className="@container relative isolate">
      <div
        className={cn(
          "absolute inset-0 -z-10 overflow-hidden",
          !backdrop && cn("bg-linear-to-br opacity-45", collectionTone(props.name)),
        )}
        aria-hidden
      >
        {backdrop && (
          <img
            src={backdrop}
            alt=""
            referrerPolicy="no-referrer"
            className="size-full scale-150 object-cover opacity-60 blur-3xl"
          />
        )}
      </div>
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-transparent to-card" aria-hidden />
      <div className="flex items-end gap-6 px-6 pt-14 pb-6">
        <CollectionArt
          name={props.name}
          tracks={tracks}
          className="size-[clamp(8rem,26cqw,13rem)] rounded-lg shadow-2xl shadow-black/25 dark:shadow-black/60"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{props.kind}</p>
          <h1 className="mt-1 line-clamp-2 pb-1 text-[clamp(1.75rem,7cqw,4.5rem)] leading-[1.05] font-extrabold tracking-tighter text-balance break-words">
            {props.title}
          </h1>
          {props.subtitle && <p className="mt-2 text-sm text-foreground/75">{props.subtitle}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 px-6 pb-4">
        <BigPlayButton tracks={tracks} />
        <Button
          variant="ghost"
          size="icon-lg"
          title="Ordem aleatória"
          aria-label="Tocar em ordem aleatória"
          disabled={!tracks.length}
          onClick={() => usePlayer.getState().playShuffled(tracks)}
          className="text-muted-foreground [&_svg]:size-5"
        >
          <Shuffle />
        </Button>
        {props.actions}
        {props.search && <div className="ml-auto w-56">{props.search}</div>}
      </div>
      {props.toolbar && <div className="px-6 pb-4">{props.toolbar}</div>}
    </header>
  );
}

/** Playlist, favorites, downloads or library: what it is, then its tracks. */
export function CollectionPage(props: CollectionPageProps) {
  const { tracks } = props;
  const list = {
    tracks,
    playlistId: props.playlistId,
    onRemove: props.onRemove,
    selection: props.selection,
  };
  if (useCompact()) {
    return (
      <>
        <ViewHeader
          title={props.title}
          subtitle={props.subtitle}
          search={props.search}
          actions={
            <>
              {props.actions}
              {tracks.length > 0 && <PlayActions tracks={tracks} />}
            </>
          }
        >
          {props.toolbar}
        </ViewHeader>
        {tracks.length || props.before ? (
          <TrackList {...list} header={props.before} empty={props.empty} />
        ) : (
          props.empty
        )}
      </>
    );
  }
  return (
    <TrackList
      {...list}
      header={
        <>
          <Hero {...props} />
          {props.before}
        </>
      }
      empty={props.empty && <div className="flex flex-1 flex-col pt-8">{props.empty}</div>}
    />
  );
}
