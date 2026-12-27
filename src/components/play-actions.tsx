import { Play, Shuffle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Track } from "@/lib/types";
import { isPlayable, usePlayer } from "@/stores/player";

export function PlayActions({ tracks }: { tracks: Track[] }) {
  const { playList, playShuffled } = usePlayer.getState();
  return (
    <>
      <Button
        variant="outline"
        size="icon"
        aria-label="Tocar em ordem aleatória"
        disabled={!tracks.length}
        onClick={() => playShuffled(tracks)}
      >
        <Shuffle />
      </Button>
      <Button
        disabled={!tracks.length}
        onClick={() => playList(tracks, Math.max(0, tracks.findIndex(isPlayable)))}
      >
        <Play className="fill-current" /> <span className="max-[400px]:sr-only">Tocar</span>
      </Button>
    </>
  );
}
