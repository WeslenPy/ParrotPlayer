import { useState } from "react";
import {
  LoaderCircle,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { currentTrack, usePlayer } from "@/stores/player";

export const sliderValue = (value: number | readonly number[]) =>
  typeof value === "number" ? value : value[0];

/** Quiet until pointed at or focused, when the accent and the thumb appear. */
export const barSlider =
  "[&_[data-slot=slider-track]]:bg-foreground/25 [&_[data-slot=slider-range]]:bg-foreground hover:[&_[data-slot=slider-range]]:bg-primary focus-within:[&_[data-slot=slider-range]]:bg-primary [&_[data-slot=slider-thumb]]:border-0 [&_[data-slot=slider-thumb]]:opacity-0 hover:[&_[data-slot=slider-thumb]]:opacity-100 focus-within:[&_[data-slot=slider-thumb]]:opacity-100 pointer-coarse:[&_[data-slot=slider-thumb]]:opacity-100 [&>*]:h-4";

export function PlayButton({ className }: { className?: string }) {
  const track = usePlayer(currentTrack);
  const playing = usePlayer((s) => s.playing);
  const loading = usePlayer((s) => s.loading);
  return (
    <Button
      size="icon-lg"
      // The parrot pecks it; see src/components/pet/pet.tsx.
      data-peck
      aria-label={playing || loading ? "Pausar" : "Tocar"}
      disabled={!track}
      onClick={usePlayer.getState().toggle}
      className={cn("rounded-full", className)}
    >
      {loading ? (
        <LoaderCircle className="animate-spin" />
      ) : playing ? (
        <Pause className="fill-current" />
      ) : (
        <Play className="fill-current" />
      )}
    </Button>
  );
}

/** Shuffle, previous, play, next and repeat. `large` suits thumbs. */
export function Transport({ large }: { large?: boolean }) {
  const hasTrack = usePlayer((s) => currentTrack(s) !== undefined);
  const shuffled = usePlayer((s) => s.shuffled);
  const repeat = usePlayer((s) => s.repeat);
  const { toggleShuffle, previous, next, cycleRepeat } = usePlayer.getState();
  const RepeatIcon = repeat === "one" ? Repeat1 : Repeat;
  const repeatLabel = `Repetir: ${{ off: "desligado", all: "a fila", one: "esta faixa" }[repeat]}`;
  const size = large && "size-12 [&_svg:not([class*='size-'])]:size-5";
  const skipSize = large && "size-14 [&_svg:not([class*='size-'])]:size-7";
  const toggleColor = (on: boolean) =>
    on ? "text-primary hover:text-primary" : "text-muted-foreground";

  return (
    <div className={cn("flex items-center gap-2", large && "w-full justify-between gap-0")}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Ordem aleatória"
        aria-pressed={shuffled}
        onClick={toggleShuffle}
        className={cn(toggleColor(shuffled), size)}
      >
        <Shuffle />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Anterior"
        disabled={!hasTrack}
        onClick={previous}
        className={cn(skipSize)}
      >
        <SkipBack className="fill-current" />
      </Button>
      <PlayButton
        className={
          large
            ? "size-16 [&_svg:not([class*='size-'])]:size-7"
            : "bg-foreground text-background hover:scale-105 hover:bg-foreground"
        }
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label="Próxima"
        disabled={!hasTrack}
        onClick={next}
        className={cn(skipSize)}
      >
        <SkipForward className="fill-current" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={repeatLabel}
        title={repeatLabel}
        onClick={cycleRepeat}
        className={cn(toggleColor(repeat !== "off"), size)}
      >
        <RepeatIcon />
      </Button>
    </div>
  );
}

export function SeekBar({ large }: { large?: boolean }) {
  const position = usePlayer((s) => s.position);
  const duration = usePlayer((s) => s.duration);
  const live = usePlayer((s) => currentTrack(s)?.source === "radio");
  const loading = usePlayer((s) => s.loading);
  // While dragging, the thumb follows the pointer instead of the playback.
  const [dragging, setDragging] = useState<number | null>(null);

  if (live) {
    return (
      <p className={cn("h-4 text-xs text-primary", large && "h-10 text-center text-sm")}>
        {loading ? "Conectando…" : "Ao vivo"}
      </p>
    );
  }
  const shown = Math.min(dragging ?? position, duration);
  const slider = (
    <Slider
      aria-label="Posição da faixa"
      value={[shown]}
      max={duration || 1}
      step={1}
      disabled={!duration}
      onValueChange={(value) => setDragging(sliderValue(value))}
      onValueCommitted={(value) => {
        setDragging(null);
        usePlayer.getState().seek(sliderValue(value));
      }}
      className={cn(
        "flex-1",
        large
          ? "[&_[data-slot=slider-thumb]]:size-4 [&_[data-slot=slider-thumb]]:after:-inset-4 [&_[data-slot=slider-track]]:h-1.5 [&>*]:h-6"
          : barSlider,
      )}
    />
  );
  if (large) {
    return (
      <div className="h-10 text-xs text-muted-foreground tabular-nums">
        {slider}
        <div className="flex justify-between">
          <span>{formatTime(shown)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>
    );
  }
  return (
    <div className="flex h-4 w-full items-center gap-2 text-xs text-muted-foreground tabular-nums">
      <span className="w-12 text-right">{formatTime(shown)}</span>
      {slider}
      <span className="w-12">{formatTime(duration)}</span>
    </div>
  );
}
