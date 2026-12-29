import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Check, Clock, Pause, Play } from "lucide-react";
import { Cover } from "@/components/cover";
import { Equalizer } from "@/components/equalizer";
import { FavoriteButton } from "@/components/favorite-button";
import { Origin } from "@/components/origin";
import { SwipeRow, closeSwipe } from "@/components/swipe-row";
import { TrackMenu } from "@/components/track-menu";
import { useCompact } from "@/hooks/use-compact";
import { formatTime } from "@/lib/format";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCache } from "@/stores/cache";
import { useLibrary } from "@/stores/library";
import { useOnline } from "@/stores/online";
import { currentTrack, isPlayable, usePlayer } from "@/stores/player";

export interface Selection {
  ids: ReadonlySet<string>;
  toggle: (id: string) => void;
  /** Something to know about a track before choosing it. */
  note?: (track: Track) => string | null;
}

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
  // Availability depends on these stores.
  useOnline((s) => s.online);
  useLibrary((s) => track.id in s.downloadsById);
  useCache((s) => track.id in s.cached);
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
        className="absolute inset-0 rounded-lg outline-none disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/60"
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

/** While choosing several, the whole row is a checkbox. */
function SelectRow({ track, selection }: { track: Track; selection: Selection }) {
  const checked = selection.ids.has(track.id);
  const note = selection.note?.(track);
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => selection.toggle(track.id)}
      className={cn(
        "flex h-14 w-full items-center gap-3 rounded-md px-3 text-left outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset compact:h-16",
        checked && "bg-primary/15 hover:bg-primary/20",
      )}
    >
      <span
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-md border-2",
          checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/60",
        )}
        aria-hidden
      >
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
      <Cover track={track} className="compact:size-11" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{track.title}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {track.artist} · {formatTime(track.duration)}
        </span>
      </span>
      {note && (
        <span className="max-w-[45%] shrink-0 truncate rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">
          {note}
        </span>
      )}
    </button>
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
  /** Sliding a row to the left offers this. */
  onRemove?: (track: Track) => void;
  selection?: Selection;
}) {
  const { tracks, playlistId, header, selection, onRemove } = props;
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

  function renderRow(index: number) {
    const track = tracks[index];
    if (selection) return <SelectRow track={track} selection={selection} />;
    const row = (
      <RowComponent
        track={track}
        index={index}
        showAlbum={showAlbum}
        playlistId={playlistId}
        onPlay={() => usePlayer.getState().playList(tracks, index)}
      />
    );
    if (!onRemove) return row;
    return (
      <SwipeRow label={`Ocultar ${track.title} da biblioteca`} onRemove={() => onRemove(track)}>
        {row}
      </SwipeRow>
    );
  }

  return (
    <div ref={scroller} onScroll={onRemove && closeSwipe} className={cn("relative min-h-0 flex-1 overflow-y-auto", isEmpty && "flex flex-col")}>
      <div ref={top}>{header}</div>
      {header && !compact && !isEmpty && !selection && <ColumnTitles showAlbum={showAlbum} />}
      {isEmpty && props.empty}
      <div ref={list} className="relative mx-4 compact:mx-2" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((item) => (
          <div
            key={item.key}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${item.start - scrollMargin}px)` }}
          >
            {renderRow(item.index)}
          </div>
        ))}
      </div>
    </div>
  );
}
