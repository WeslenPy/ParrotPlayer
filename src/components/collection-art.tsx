import { Download, HardDrive, Heart, ListMusic, RadioTower } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Cover } from "@/components/cover";
import { ChosenCover } from "@/components/playlist-cover";
import { coverUrl } from "@/lib/cover";
import type { PlaylistCover, Track, View } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Look of the collections that have no cover of their own. */
const LOOKS: Partial<Record<View["name"], { icon: LucideIcon; tone: string }>> = {
  favorites: { icon: Heart, tone: "from-primary to-rose-600" },
  library: { icon: HardDrive, tone: "from-teal-400 to-emerald-800" },
  downloads: { icon: Download, tone: "from-sky-400 to-blue-800" },
  radio: { icon: RadioTower, tone: "from-fuchsia-400 to-purple-800" },
};

export const collectionTone = (name: View["name"]) =>
  LOOKS[name]?.tone ?? "from-neutral-500 to-neutral-800";

/** Icon tile; for a playlist, its own cover or those of the first tracks. */
export function CollectionArt(props: {
  name: View["name"];
  tracks?: Track[];
  cover?: PlaylistCover;
  /** Lets a drawn cover move. For large ones. */
  moving?: boolean;
  className?: string;
}) {
  const look = LOOKS[props.name];
  const covers = look
    ? []
    : [...new Map((props.tracks ?? []).map((t) => [coverUrl(t), t])).entries()]
        .filter(([url]) => url)
        .map(([, track]) => track);
  const Icon = look?.icon ?? ListMusic;

  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-md bg-linear-to-br text-white",
        collectionTone(props.name),
        props.className,
      )}
      aria-hidden
    >
      {props.cover ? (
        <ChosenCover cover={props.cover} moving={props.moving} />
      ) : covers.length >= 4 ? (
        <span className="grid size-full grid-cols-2">
          {covers.slice(0, 4).map((track) => (
            <Cover key={track.id} track={track} className="size-full rounded-none" />
          ))}
        </span>
      ) : covers.length ? (
        <Cover track={covers[0]} className="size-full rounded-none" />
      ) : (
        <Icon className={cn("size-2/5", props.name === "favorites" && "fill-current")} />
      )}
    </span>
  );
}
