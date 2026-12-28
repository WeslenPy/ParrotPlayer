import { X } from "lucide-react";
import { Cover } from "@/components/cover";
import { FavoriteButton } from "@/components/favorite-button";
import { QueueList, upcomingLabel, useUpcoming } from "@/components/queue-sheet";
import { TrackMenu } from "@/components/track-menu";
import { Button } from "@/components/ui/button";
import { Chips } from "@/components/view-header";
import { providerLabel } from "@/lib/providers";
import type { Track } from "@/lib/types";
import { currentTrack, usePlayer } from "@/stores/player";
import { useUi } from "@/stores/ui";

function origin(track: Track) {
  if (track.source === "local") return "Arquivo local";
  if (track.source === "radio") return "Rádio ao vivo";
  return providerLabel(track.source);
}

function Playing({ track }: { track: Track }) {
  const next = usePlayer((s) => s.items[s.index + 1]);
  const index = usePlayer((s) => s.index);
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
      <div data-perch="cover">
        <Cover track={track} className="aspect-square h-auto w-full rounded-lg shadow-xl shadow-black/15 dark:shadow-black/40" />
      </div>
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-xl leading-snug font-bold">{track.title}</p>
          <p className="truncate text-sm text-muted-foreground">{track.artist}</p>
        </div>
        <FavoriteButton track={track} className="text-muted-foreground" />
        <TrackMenu track={track} />
      </div>
      <dl data-perch="origin" className="space-y-3 rounded-lg bg-secondary p-4 text-sm">
        {track.album && (
          <div>
            <dt className="text-xs text-muted-foreground">Álbum</dt>
            <dd className="font-medium">{track.album}</dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-muted-foreground">Origem</dt>
          <dd className="font-medium">{origin(track)}</dd>
        </div>
      </dl>
      {next && (
        <section data-perch="next" className="rounded-lg bg-secondary p-2">
          <div className="flex items-center justify-between px-2 py-1">
            <h3 className="text-sm font-semibold">A seguir</h3>
            <Button
              variant="link"
              size="sm"
              onClick={() => useUi.setState({ panel: "queue" })}
              className="px-0 text-muted-foreground hover:text-foreground"
            >
              Abrir fila
            </Button>
          </div>
          <button
            type="button"
            onClick={() => usePlayer.getState().jumpTo(index + 1)}
            className="flex w-full items-center gap-3 rounded-md p-2 text-left outline-none hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Cover track={next.track} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{next.track.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {next.track.artist}
              </span>
            </span>
          </button>
        </section>
      )}
    </div>
  );
}

function Queue() {
  const upcoming = useUpcoming();
  return (
    <>
      <div className="flex h-9 shrink-0 items-center justify-between px-4 text-xs text-muted-foreground">
        {upcomingLabel(upcoming)}
        {upcoming > 0 && (
          <Button variant="ghost" size="sm" onClick={usePlayer.getState().clearUpcoming}>
            Limpar próximas
          </Button>
        )}
      </div>
      <QueueList />
    </>
  );
}

/** Right column of the wide layout. */
export function SidePanel() {
  const panel = useUi((s) => s.panel);
  const track = usePlayer(currentTrack);
  if (!panel || !track) return null;
  return (
    <aside
      aria-label="Reprodução"
      className="flex w-76 shrink-0 flex-col overflow-hidden rounded-lg bg-card narrow:w-70"
    >
      <div className="flex shrink-0 items-center justify-between p-4 pb-3">
        <Chips
          label="Painel"
          value={panel}
          onChange={(value) => useUi.setState({ panel: value })}
          options={[
            { value: "playing", label: "Tocando" },
            { value: "queue", label: "Fila" },
          ]}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Fechar painel"
          onClick={() => useUi.setState({ panel: null })}
        >
          <X />
        </Button>
      </div>
      {panel === "queue" ? <Queue /> : <Playing key={track.id} track={track} />}
    </aside>
  );
}
