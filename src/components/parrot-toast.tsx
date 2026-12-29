import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { CircleCheck, Info, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Cover } from "@/components/cover";
import { Parrot } from "@/components/pet/parrot";
import { Button } from "@/components/ui/button";
import { countTracks } from "@/lib/format";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { REACTIONS } from "@/pet/habits";
import type { Look, Reaction } from "@/pet/habits";
import { useLibrary } from "@/stores/library";
import { useBelly, useCare, useOutfit } from "@/stores/pet-care";
import { usePreferences } from "@/stores/preferences";
import { navigate, useUi } from "@/stores/ui";

export type Tone = "good" | "bad" | "info" | "busy";

const TONES: Record<Tone, { icon: typeof Info; tile: string; ink: string }> = {
  good: { icon: CircleCheck, tile: "bg-emerald-500/20", ink: "text-emerald-600 dark:text-emerald-400" },
  bad: { icon: TriangleAlert, tile: "bg-red-500/20", ink: "text-destructive" },
  info: { icon: Info, tile: "bg-sky-500/20", ink: "text-sky-600 dark:text-sky-400" },
  busy: { icon: LoaderCircle, tile: "bg-orange-500/20", ink: "text-primary" },
};

/** What it does while there is something to carry. Never ends. */
const CARRYING: Look = { body: "step", wings: "carry", props: "box" };

/** Acts once and then stands there, for as long as the toast stays. */
function Bird({ pose }: { pose: Reaction | "carrying" }) {
  const outfit = useOutfit();
  const belly = useBelly();
  const habit = pose === "carrying" ? null : REACTIONS[pose];
  const [acted, setActed] = useState(false);
  useEffect(() => {
    if (!habit) return;
    const timer = setTimeout(() => setActed(true), habit.ms);
    return () => clearTimeout(timer);
  }, [habit]);
  const look: Look = !habit ? CARRYING : acted ? { body: "still" } : habit;
  return (
    <div className="pet-toast" style={{ "--pet-ms": `${habit?.ms ?? 1000}ms` } as CSSProperties}>
      <Parrot key={String(acted)} look={look} outfit={outfit} belly={belly} />
    </div>
  );
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

/** A message brought by the parrot, or by an icon when it is turned off. */
export function ParrotToast(props: {
  id: string | number;
  tone: Tone;
  pose: Reaction | "carrying";
  title: string;
  description?: ReactNode;
  /** From 0 to 1; null while unknown. */
  progress?: number | null;
  track?: Track;
  action?: ToastAction;
}) {
  const { id, tone, track, action, progress } = props;
  const shown = usePreferences((s) => s.pet);
  const { icon: Icon, tile, ink } = TONES[tone];
  return (
    <div className="flex w-full items-center gap-3 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-xl shadow-black/15 dark:shadow-black/50">
      <div aria-hidden className={cn("relative w-16 shrink-0 self-stretch rounded-xl", shown ? "min-h-16" : "min-h-12", tile)}>
        {shown ? (
          <Bird key={props.pose} pose={props.pose} />
        ) : (
          <Icon className={cn("absolute inset-0 m-auto size-6", ink, tone === "busy" && "animate-spin")} />
        )}
      </div>
      <div className="min-w-0 flex-1 py-1">
        <p className="line-clamp-2 text-sm leading-snug font-semibold">{props.title}</p>
        {props.description && (
          <p className="mt-0.5 line-clamp-2 text-xs break-words text-muted-foreground">{props.description}</p>
        )}
        {progress !== undefined && (
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-foreground/15">
            <div
              className={cn("h-full rounded-full bg-primary transition-[width]", progress === null && "w-1/4 animate-pulse")}
              style={progress === null ? undefined : { width: `${progress * 100}%` }}
            />
          </div>
        )}
      </div>
      {action ? (
        <Button
          variant="secondary"
          size="sm"
          className="shrink-0 compact:h-10"
          onClick={() => {
            toast.dismiss(id);
            action.onClick();
          }}
        >
          {action.label}
        </Button>
      ) : (
        track && <Cover track={track} className="size-11" />
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Fechar aviso"
        onClick={() => toast.dismiss(id)}
        className="-ml-1 shrink-0 text-muted-foreground compact:size-10"
      >
        <X />
      </Button>
    </div>
  );
}

/** Where the downloads are, unless that is what is on screen. */
function useSeeDownloads(): ToastAction | undefined {
  const there = useUi((s) => s.view.name === "downloads");
  if (there) return undefined;
  return {
    label: "Ver",
    onClick: () => {
      useUi.setState({ playerOpen: false, queueOpen: false });
      navigate({ name: "downloads" });
    },
  };
}

/** Follows every download that is running, and leaves with the last one. */
export function DownloadingToast({ id }: { id: string | number }) {
  const progress = useLibrary((s) => s.progress);
  const pending = useLibrary((s) => s.pending);
  const running = pending.filter((p) => p.track.id in progress);
  const count = running.length;
  useEffect(() => {
    if (!count) toast.dismiss(id);
  }, [id, count]);
  const known = running.flatMap(({ track }) => progress[track.id] ?? []);
  const share = known.length ? known.reduce((sum, p) => sum + p, 0) / count : null;
  return (
    <ParrotToast
      id={id}
      tone="busy"
      pose="carrying"
      title={count > 1 ? `Baixando ${countTracks(count)}` : "Baixando"}
      description={count > 1 ? undefined : running[0]?.track.title}
      progress={share}
      action={useSeeDownloads()}
    />
  );
}

/** What has just been downloaded, in a single toast however many they are. */
export function DeliveredToast({ id, tracks }: { id: string | number; tracks: Track[] }) {
  const name = useCare((s) => s.name);
  const shown = usePreferences((s) => s.pet);
  const many = tracks.length > 1;
  const what = many ? countTracks(tracks.length) : "sua música";
  return (
    <ParrotToast
      id={id}
      tone="good"
      pose="downloaded"
      title={shown ? `${name} trouxe ${what}` : many ? `${what} no aparelho` : "Disponível offline"}
      description={many ? "Já tocam sem internet." : tracks[0].title}
      action={useSeeDownloads()}
    />
  );
}
