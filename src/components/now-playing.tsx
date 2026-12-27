import { ChevronDown, ListMusic } from "lucide-react";
import { Cover } from "@/components/cover";
import { FavoriteButton } from "@/components/favorite-button";
import { Origin } from "@/components/origin";
import { Pet } from "@/components/pet/pet";
import { SeekBar, Transport } from "@/components/player-controls";
import { TrackMenu } from "@/components/track-menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { currentTrack, usePlayer } from "@/stores/player";
import { usePreferences } from "@/stores/preferences";
import { useUi } from "@/stores/ui";

/** Full-screen player of the compact layout. */
export function NowPlaying() {
  const open = useUi((s) => s.playerOpen);
  const track = usePlayer(currentTrack);
  const pet = usePreferences((s) => s.pet);
  return (
    <Sheet
      open={open && track !== undefined}
      onOpenChange={(playerOpen) => useUi.setState({ playerOpen })}
    >
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="h-full! gap-0 border-0! bg-background p-0"
      >
        {track && (
          <>
            <div className="flex shrink-0 items-center justify-between px-2 pt-2 rail:absolute rail:inset-x-0 rail:top-0">
              <Button
                variant="ghost"
                aria-label="Fechar player"
                onClick={() => useUi.setState({ playerOpen: false })}
                className="size-12"
              >
                <ChevronDown className="size-6" />
              </Button>
              <TrackMenu track={track} />
            </div>
            <div className="mx-auto flex min-h-0 w-full max-w-md flex-1 flex-col px-6 pb-6 rail:max-w-4xl rail:flex-row rail:items-center rail:gap-10 rail:px-16 rail:py-6">
              {/* A size container keeps the cover square in whatever space is left. */}
              <div className="@container-[size] grid min-h-0 flex-1 place-items-center rail:h-full rail:flex-[0.8]">
                <Cover track={track} className="size-[min(100cqw,92cqh)] rounded-2xl" />
              </div>
              <div data-perch="controls" className="shrink-0 space-y-5 pt-4 rail:min-w-0 rail:flex-1 rail:space-y-3 rail:pt-0">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <SheetTitle className="line-clamp-2 text-xl leading-snug font-semibold">
                      {track.title}
                    </SheetTitle>
                    <SheetDescription className="truncate text-base">
                      {track.artist}
                    </SheetDescription>
                  </div>
                  <FavoriteButton track={track} className="text-muted-foreground" />
                </div>
                <SeekBar large />
                <Transport large />
                <div className="flex items-center justify-between">
                  <Origin track={track} />
                  <Button
                    variant="ghost"
                    onClick={() => useUi.setState({ queueOpen: true })}
                    className="h-11 px-3 text-muted-foreground"
                  >
                    <ListMusic className="size-5" /> Fila
                  </Button>
                </div>
              </div>
            </div>
            {/* Outside the sheet, a tap on the parrot would close it. */}
            {pet && open && <Pet />}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
