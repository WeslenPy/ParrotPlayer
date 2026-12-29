import { useRef } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCache } from "@/stores/cache";
import { useOnline } from "@/stores/online";
import { currentTrack, isPlayable, usePlayer } from "@/stores/player";

export function TrackCard({ tracks, index }: { tracks: Track[]; index: number }) {
  const track = tracks[index];
  const current = usePlayer((s) => currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing && currentTrack(s)?.id === track.id);
  useOnline((s) => s.online);
  useCache((s) => track.id in s.cached);
  const playable = isPlayable(track);
  const { toggle, playList } = usePlayer.getState();
  return (
    <button
      type="button"
      disabled={!playable}
      aria-label={playing ? `Pausar ${track.title}` : `Tocar ${track.title}`}
      onClick={() => (current ? toggle() : playList(tracks, index))}
      className="group w-full min-w-0 rounded-lg p-3 text-left transition-colors outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-45"
    >
      <span className="relative block">
        <Cover
          track={track}
          className="aspect-square h-auto w-full rounded-md shadow-lg shadow-black/15 dark:shadow-black/40"
        />
        <span
          className={cn(
            "absolute right-2 bottom-2 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-black/15 dark:shadow-black/40 transition-all duration-200",
            !playing &&
              "translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100",
          )}
          aria-hidden
        >
          {playing ? (
            <Pause className="size-5 fill-current" />
          ) : (
            <Play className="size-5 translate-x-px fill-current" />
          )}
        </span>
      </span>
      <span className={cn("mt-3 block truncate text-sm font-medium", current && "text-primary")}>
        {track.title}
      </span>
      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{track.artist}</span>
    </button>
  );
}

/** Row of cards that scrolls sideways. */
export function Shelf(props: { title: string; action?: ReactNode; tracks: Track[] }) {
  const row = useRef<HTMLDivElement>(null);
  const scroll = (direction: 1 | -1) =>
    row.current?.scrollBy({
      left: direction * row.current.clientWidth * 0.8,
      behavior: "smooth",
    });
  return (
    <section className="group/shelf">
      <div className="flex items-center gap-1 px-6">
        <h2 className="min-w-0 flex-1 truncate text-xl font-bold tracking-tight">{props.title}</h2>
        {props.action}
        <Button variant="ghost" size="icon" aria-label="Voltar" onClick={() => scroll(-1)}>
          <ChevronLeft />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Avançar" onClick={() => scroll(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div
        ref={row}
        className="mt-1 flex scroll-px-3 snap-x overflow-x-auto px-3 [scrollbar-width:none]"
      >
        {props.tracks.map((track, index) => (
          <div key={track.id} className="w-44 shrink-0 snap-start">
            <TrackCard tracks={props.tracks} index={index} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function CardGrid({ tracks }: { tracks: Track[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] px-3 pb-6">
      {tracks.map((track, index) => (
        <TrackCard key={track.id} tracks={tracks} index={index} />
      ))}
    </div>
  );
}
