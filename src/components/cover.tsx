import { useState } from "react";
import { Music2, RadioTower } from "lucide-react";
import { coverUrl } from "@/lib/cover";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";

export function Cover({ track, className }: { track: Track; className?: string }) {
  const url = coverUrl(track);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const Icon = track.source === "radio" ? RadioTower : Music2;
  return (
    <div
      className={cn(
        "grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground",
        className,
      )}
    >
      {url && url !== failedUrl ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(url)}
          className="size-full object-cover"
        />
      ) : (
        <Icon className="size-2/5" aria-hidden />
      )}
    </div>
  );
}
