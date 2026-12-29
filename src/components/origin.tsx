import { Cloud, Download, HardDrive, RadioTower, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canDownload } from "@/lib/providers";
import type { Track } from "@/lib/types";
import { useCache } from "@/stores/cache";
import { useLibrary } from "@/stores/library";

/** Where a track plays from, and the way to bring it offline when allowed. */
export function Origin({ track }: { track: Track }) {
  const onDisk = useLibrary((s) => track.source === "local" || track.id in s.downloadsById);
  const kept = useCache((s) => track.id in s.cached);
  const progress = useLibrary((s) => s.progress[track.id]);
  const { download, cancelDownload } = useLibrary.getState();

  if (progress !== undefined) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => cancelDownload(track)}
        aria-label={`Cancelar download de ${track.title}`}
        className="text-primary tabular-nums compact:h-11"
      >
        {progress === null ? "…" : `${Math.round(progress * 100)}%`}
        <X />
      </Button>
    );
  }
  if (onDisk) {
    return (
      <span title="No aparelho: toca offline" className="grid size-7 place-items-center text-primary compact:size-11">
        <HardDrive className="size-4" aria-label="No aparelho" />
      </span>
    );
  }
  if (canDownload(track)) {
    return (
      <Button
        variant="ghost"
        size="icon-sm"
        title="Baixar para ouvir offline"
        aria-label={`Baixar ${track.title}`}
        onClick={() => void download(track)}
        className="text-muted-foreground compact:size-11"
      >
        <Download />
      </Button>
    );
  }
  if (kept) {
    return (
      <span title="Guardada: toca offline" className="grid size-7 place-items-center text-muted-foreground compact:size-11">
        <HardDrive className="size-4" aria-label="Guardada" />
      </span>
    );
  }
  const Icon = track.source === "radio" ? RadioTower : Cloud;
  return (
    <span title="Só online" className="grid size-7 place-items-center text-muted-foreground/60 compact:size-11">
      <Icon className="size-4" aria-label="Só online" />
    </span>
  );
}
