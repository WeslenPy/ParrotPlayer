import { ListMusic, PanelRight, Volume1, Volume2, VolumeX } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Cover } from "@/components/cover";
import { FavoriteButton } from "@/components/favorite-button";
import { SeekBar, Transport, barSlider, sliderValue } from "@/components/player-controls";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { isAndroid } from "@/lib/platform";
import { currentTrack, usePlayer } from "@/stores/player";
import { useUi } from "@/stores/ui";

function VolumeControl() {
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const { setVolume, toggleMute } = usePlayer.getState();
  const level = muted ? 0 : volume;
  const Icon = level === 0 ? VolumeX : level < 0.5 ? Volume1 : Volume2;
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label={muted ? "Ativar som" : "Silenciar"}
        onClick={toggleMute}
      >
        <Icon />
      </Button>
      <div className="w-24 shrink-0">
        <Slider
          aria-label="Volume"
          value={[level]}
          max={1}
          step={0.01}
          onValueChange={(value) => setVolume(sliderValue(value))}
          className={barSlider}
        />
      </div>
    </div>
  );
}

/** Shows or hides a page of the right column. */
function PanelButton(props: { panel: "playing" | "queue"; label: string; icon: LucideIcon }) {
  const open = useUi((s) => s.panel === props.panel);
  const hasTrack = usePlayer((s) => currentTrack(s) !== undefined);
  return (
    <Button
      variant="ghost"
      size="icon"
      title={props.label}
      aria-label={props.label}
      aria-pressed={open}
      disabled={!hasTrack}
      onClick={() => useUi.setState({ panel: open ? null : props.panel })}
      className={open ? "text-primary hover:text-primary" : "text-muted-foreground"}
    >
      <props.icon />
    </Button>
  );
}

/** Bottom bar of the wide layout. */
export function PlayerBar() {
  const track = usePlayer(currentTrack);
  return (
    <footer data-perch="player" className="grid h-20 shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-4 px-4">
      <div className="flex min-w-0 items-center gap-3">
        {track && (
          <>
            <Cover track={track} className="size-14" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{track.title}</p>
              <p className="truncate text-xs text-muted-foreground">{track.artist}</p>
            </div>
            <FavoriteButton track={track} className="text-muted-foreground" />
          </>
        )}
      </div>
      <div className="flex flex-col items-center gap-1.5">
        <Transport />
        <SeekBar />
      </div>
      <div className="flex items-center justify-end gap-2">
        <PanelButton panel="playing" label="Tocando agora" icon={PanelRight} />
        <PanelButton panel="queue" label="Fila de reprodução" icon={ListMusic} />
        {/* Phones and tablets have hardware buttons for this. */}
        {!isAndroid && <VolumeControl />}
      </div>
    </footer>
  );
}
