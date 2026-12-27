import { WifiOff } from "lucide-react";
import { Cover } from "@/components/cover";
import { PlayButton } from "@/components/player-controls";
import { useOnline } from "@/stores/online";
import { currentTrack, usePlayer } from "@/stores/player";
import { useUi } from "@/stores/ui";

function Progress() {
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const ratio = duration ? Math.min(position / duration, 1) : 0;
  return (
    <div className="absolute inset-x-0 top-0 h-0.5 bg-muted" aria-hidden>
      <div className="h-full origin-left bg-primary" style={{ transform: `scaleX(${ratio})` }} />
    </div>
  );
}

/** Compact counterpart of the player bar; opens the full-screen player. */
export function MiniPlayer() {
  const online = useOnline((s) => s.online);
  const track = usePlayer(currentTrack);
  return (
    <div data-perch="player" className="min-w-0">
      {!online && (
        <p
          role="status"
          className="flex items-center justify-center gap-2 bg-secondary py-1 text-xs text-muted-foreground"
        >
          <WifiOff className="size-3.5" aria-hidden /> Offline: tocando do aparelho
        </p>
      )}
      {track && (
        <div className="relative flex h-16 items-center gap-3 bg-card pr-3 pl-2">
          <Progress />
          <button
            type="button"
            aria-label={`Abrir player: ${track.title}`}
            onClick={() => useUi.setState({ playerOpen: true })}
            className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Cover track={track} className="size-11" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{track.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{track.artist}</span>
            </span>
          </button>
          <PlayButton className="size-11 [&_svg:not([class*='size-'])]:size-5" />
        </div>
      )}
    </div>
  );
}
