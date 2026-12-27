import { useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { X } from "lucide-react";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { countTracks } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePlayer } from "@/stores/player";
import { useUi } from "@/stores/ui";

/** Entries of the queue, starting near the one that is playing. */
export function QueueList() {
  const items = usePlayer((s) => s.items);
  const current = usePlayer((s) => s.index);
  const { jumpTo, removeFromQueue } = usePlayer.getState();
  const scroller = useRef<HTMLDivElement>(null);
  const [initialOffset] = useState(() => Math.max(0, (current - 1) * 56));
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => 56,
    getItemKey: (index) => items[index].key,
    initialOffset,
    overscan: 6,
  });

  return (
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map(({ index, key, start }) => {
            const { track } = items[index];
            return (
              <div
                key={key}
                style={{ transform: `translateY(${start}px)` }}
                className={cn(
                  "group absolute inset-x-0 top-0 flex h-14 items-center gap-1 rounded-lg px-2 hover:bg-muted/60",
                  index < current && "opacity-50",
                )}
              >
                <button
                  type="button"
                  onClick={() => jumpTo(index)}
                  aria-current={index === current || undefined}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Cover track={track} />
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-sm font-medium",
                        index === current && "text-primary",
                      )}
                    >
                      {track.title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {track.artist}
                    </span>
                  </span>
                </button>
                {index !== current && (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="compact:size-11"
                    aria-label={`Remover ${track.title} da fila`}
                    onClick={() => removeFromQueue(key as string)}
                  >
                    <X />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
  );
}

export const useUpcoming = () => usePlayer((s) => Math.max(0, s.items.length - s.index - 1));

export const upcomingLabel = (count: number) =>
  count ? `${countTracks(count)} a seguir` : "Nada a seguir";

/** Queue of the compact layout. */
export function QueueSheet() {
  const open = useUi((s) => s.queueOpen);
  const upcoming = useUpcoming();
  return (
    <Sheet open={open} onOpenChange={(queueOpen) => useUi.setState({ queueOpen })}>
      <SheetContent className="gap-0 compact:w-full! compact:max-w-none!">
        <SheetHeader>
          <SheetTitle>Fila</SheetTitle>
          <SheetDescription>{upcomingLabel(upcoming)}</SheetDescription>
          {upcoming > 0 && (
            <Button
              variant="outline"
              size="sm"
              className="mt-2 self-start"
              onClick={usePlayer.getState().clearUpcoming}
            >
              Limpar próximas
            </Button>
          )}
        </SheetHeader>
        <QueueList />
      </SheetContent>
    </Sheet>
  );
}
