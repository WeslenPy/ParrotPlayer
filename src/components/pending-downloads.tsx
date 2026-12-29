import { RotateCw, X } from "lucide-react";
import { Cover } from "@/components/cover";
import { Button } from "@/components/ui/button";
import type { PendingDownload } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useLibrary } from "@/stores/library";

function PendingRow({ item: { track, error } }: { item: PendingDownload }) {
  const progress = useLibrary((s) => s.progress[track.id]);
  const { download, cancelDownload } = useLibrary.getState();
  const running = progress !== undefined;
  const percent = running && progress !== null ? Math.round(progress * 100) : null;

  let status = error ?? "Interrompido";
  if (running) status = percent === null ? "Aguardando…" : `Baixando, ${percent}%`;

  return (
    <li className="flex h-16 items-center gap-3 px-2">
      <Cover track={track} className="size-11" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{track.title}</p>
        <p className="truncate text-xs text-muted-foreground" title={status}>
          {track.artist && `${track.artist} · `}
          <span className={cn(!running && error && "text-destructive")}>{status}</span>
        </p>
        {running && (
          <div
            role="progressbar"
            aria-label={`Download de ${track.title}`}
            aria-valuenow={percent ?? undefined}
            className="mt-1.5 h-1 overflow-hidden rounded-full bg-foreground/15"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${percent ?? 0}%` }}
            />
          </div>
        )}
      </div>
      {!running && (
        <Button
          variant="ghost"
          size="icon"
          title="Tentar de novo"
          aria-label={`Tentar baixar ${track.title} de novo`}
          onClick={() => void download(track)}
          className="compact:size-11"
        >
          <RotateCw />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        title={running ? "Cancelar" : "Remover da lista"}
        aria-label={
          running ? `Cancelar download de ${track.title}` : `Remover ${track.title} dos pendentes`
        }
        onClick={() => cancelDownload(track)}
        className="text-muted-foreground compact:size-11"
      >
        <X />
      </Button>
    </li>
  );
}

const Title = ({ children }: { children: string }) => (
  <h2 className="px-2 py-2 text-sm font-semibold">{children}</h2>
);

/** What is being downloaded, waits or failed. The finished ones come after it. */
export function PendingDownloads({ items, hasFinished }: { items: PendingDownload[]; hasFinished: boolean }) {
  return (
    <div className="mx-4 compact:mx-2">
      <Title>Pendentes</Title>
      <ul>
        {items.map((item) => (
          <PendingRow key={item.track.id} item={item} />
        ))}
      </ul>
      {hasFinished && <Title>Concluídos</Title>}
    </div>
  );
}
