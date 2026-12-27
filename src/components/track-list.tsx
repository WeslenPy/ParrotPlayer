import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Clock, Pause, Play } from "lucide-react";
import { Cover } from "@/components/cover";
import { Equalizer } from "@/components/equalizer";
import { FavoriteButton } from "@/components/favorite-button";
import { Origin } from "@/components/origin";
import { TrackMenu } from "@/components/track-menu";
import { useCompact } from "@/hooks/use-compact";
import { formatTime } from "@/lib/format";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLibrary } from "@/stores/library";
import { useOnline } from "@/stores/online";
import { currentTrack, isPlayable, usePlayer } from "@/stores/player";

interface RowProps {
  track: Track;
  index: number;
  showAlbum: boolean;
  playlistId?: string;
  onPlay: () => void;
}

function useRow(track: Track, onPlay: () => void) {
  const current = usePlayer((s) => currentTrack(s)?.id === track.id);
  const playing = usePlayer((s) => s.playing && currentTrack(s)?.id === track.id);
  // Availability depends on both stores.
  useOnline((s) => s.online);
  useLibrary((s) => track.id in s.downloadsById);
  const playable = isPlayable(track);
  const activate = () => (current ? usePlayer.getState().toggle() : onPlay());
  return { current, playing, playable, activate };
}

/** Whole row as one tap target, as expected on touch screens. */
function CompactRow({ track, playlistId, onPlay }: RowProps) {
  const { current, playing, playable, activate } = useRow(track, onPlay);
  return (
    <div className={cn("relative flex h-16 items-center gap-3 pl-2", !playable && "opacity-45")}>
      <button
        type="button"
        disabled={!playable}
        onClick={activate}
        aria-label={playing ? `Pausar ${track.title}` : `Tocar ${track.title}`}
        className="absolute inset-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/60"
      />
      <Cover track={track} className="pointer-events-none relative size-11" />
      <div className="pointer-events-none relative min-w-0 flex-1">
        <p className={cn("truncate text-sm font-medium", current && "text-primary")}>
          {track.title}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {track.artist}
          {track.source !== "radio" && ` · ${formatTime(track.duration)}`}
        </p>
      </div>
      <div className="relative flex shrink-0 items-center">
        <Origin track={track} />
        <TrackMenu track={track} playlistId={playlistId} />
      </div>
    </div>
  );
}

const columns = (showAlbum: boolean) =>
  showAlbum
    ? "grid-cols-[2rem_2.5rem_minmax(0,3fr)_minmax(0,2fr)_minmax(9.5rem,auto)]"
    : "grid-cols-[2rem_2.5rem_minmax(0,1fr)_minmax(9.5rem,auto)]";

/** Stays in view while the page header scrolls away. */
function ColumnTitles({ showAlbum }: { showAlbum: boolean }) {
  return (
    <div className="sticky top-0 z-10 mb-2 border-b bg-card px-4" aria-hidden>
      <div
        className={cn(
          "grid h-9 items-center gap-3 px-2 text-xs text-muted-foreground",
          columns(showAlbum),
        )}
      >
        <span className="text-center">#</span>
        <span className="col-span-2">Título</span>
        {showAlbum && <span>Álbum</span>}
        <Clock className="mr-10 size-4 justify-self-end" />
      </div>
    </div>
  );
}

function Row(props: RowProps) {
  const { track, onPlay } = props;
  const { current, playing, playable, activate } = useRow(track, onPlay);

  return (
    <div
      onClick={(e) => {
        // Tablets: one tap plays, as on phones.
        if (!window.matchMedia("(pointer: coarse)").matches) return;
        if (playable && !(e.target as HTMLElement).closest("button, [role=menu]")) activate();
      }}
      onDoubleClick={(e) => {
        if (window.matchMedia("(pointer: coarse)").matches) return;
        if (playable && !(e.target as HTMLElement).closest("button, [role=menu]")) onPlay();
      }}
      className={cn(
        "group grid h-14 items-center gap-3 rounded-md px-2 hover:bg-foreground/10 focus-within:bg-foreground/10",
        columns(props.showAlbum),
        !playable && "opacity-45",
      )}
    >
      <button
        type="button"
        disabled={!playable}
        onClick={activate}
        aria-label={playing ? `Pausar ${track.title}` : `Tocar ${track.title}`}
        className="grid size-8 place-items-center rounded-md text-sm text-muted-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            current ? "hidden" : "group-focus-within:hidden",
            playable && "group-hover:hidden",
          )}
        >
          {props.index + 1}
        </span>
        <span
          className={cn(
            current
              ? "text-primary"
              : cn("hidden group-focus-within:block", playable && "group-hover:block"),
          )}
        >
          {playing ? (
            <>
              <Equalizer className="group-focus-within:hidden group-hover:hidden" />
              <Pause className="hidden size-4 fill-current group-focus-within:block group-hover:block" />
            </>
          ) : (
            <Play className="size-4 fill-current" />
          )}
        </span>
      </button>
      <Cover track={track} />
      <div className="min-w-0">
        <p className={cn("truncate text-sm font-medium", current && "text-primary")}>
          {track.title}
        </p>
        <p className="truncate text-xs text-muted-foreground">{track.artist}</p>
      </div>
      {props.showAlbum && (
        <p className="truncate text-sm text-muted-foreground">{track.album}</p>
      )}
      <div className="flex items-center gap-1">
        <FavoriteButton
          track={track}
          className="text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
        />
        <Origin track={track} />
        <span className="w-14 text-right text-sm text-muted-foreground tabular-nums">
          {track.source === "radio" ? "ao vivo" : formatTime(track.duration)}
        </span>
        <TrackMenu track={track} playlistId={props.playlistId} />
      </div>
    </div>
  );
}

/** Virtualized, so that libraries with thousands of tracks stay smooth. */
export function TrackList(props: {
  tracks: Track[];
  playlistId?: string;
  /** Scrolls together with the tracks. */
  header?: ReactNode;
  /** Takes the place of the tracks when there are none. */
  empty?: ReactNode;
}) {
  const { tracks, playlistId, header } = props;
  const isEmpty = !tracks.length;
  const scroller = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);
  const compact = useCompact();
  const rowHeight = compact ? 64 : 56;
  const showAlbum = useMemo(() => tracks.some((t) => t.album), [tracks]);
  const virtualizer = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    getItemKey: (index) => tracks[index].id,
    overscan: 8,
    paddingEnd: 16,
    scrollMargin,
  });

  // Measurements are cached, so rotating or resizing must discard them.
  useLayoutEffect(() => virtualizer.measure(), [virtualizer, rowHeight]);
  // The rows start below a header whose height depends on its content.
  useLayoutEffect(() => {
    if (!top.current) return;
    const measure = () => setScrollMargin(list.current?.offsetTop ?? 0);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(top.current);
    return () => observer.disconnect();
  }, [isEmpty]);
  const RowComponent = compact ? CompactRow : Row;

  return (
    <div ref={scroller} className={cn("relative min-h-0 flex-1 overflow-y-auto", isEmpty && "flex flex-col")}>
      <div ref={top}>{header}</div>
      {header && !compact && !isEmpty && <ColumnTitles showAlbum={showAlbum} />}
      {isEmpty && props.empty}
      <div ref={list} className="relative mx-4 compact:mx-2" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => (
          <div
            key={item.key}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${item.start - scrollMargin}px)` }}
          >
            <RowComponent
              track={tracks[item.index]}
              index={item.index}
              showAlbum={showAlbum}
              playlistId={playlistId}
              onPlay={() => usePlayer.getState().playList(tracks, item.index)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
