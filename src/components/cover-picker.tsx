import { useRef } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { ImagePlus, LayoutGrid } from "lucide-react";
import { CollectionArt } from "@/components/collection-art";
import { ParrotIcon } from "@/components/pet/parrot-icon";
import { DEFAULT_DRAWING, Drawing, FIGURES, TONES } from "@/components/playlist-cover";
import { squareImage } from "@/lib/cover-image";
import { notify } from "@/lib/notify";
import type { PlaylistCover, Track } from "@/lib/types";
import { cn } from "@/lib/utils";

const ring = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover";

function Kind(props: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      onClick={props.onClick}
      className={cn(
        "flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors compact:h-10 [&_svg]:size-4",
        ring,
        props.active ? "bg-foreground text-background" : "bg-secondary text-muted-foreground hover:text-foreground",
      )}
    >
      {props.children}
    </button>
  );
}

const chosen = "ring-2 ring-primary ring-offset-2 ring-offset-popover";

/** The covers of the tracks, a picture of the user or a drawing of the parrot. */
export function CoverPicker(props: {
  cover?: PlaylistCover;
  tracks: Track[];
  onChange: (cover?: PlaylistCover) => void;
  /** Beside the preview. */
  children: ReactNode;
}) {
  const { cover, tracks, onChange } = props;
  const file = useRef<HTMLInputElement>(null);
  const drawing = cover?.kind === "drawing" ? cover : null;

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const picture = event.target.files?.[0];
    // So that the same file can be chosen again.
    event.target.value = "";
    if (!picture) return;
    try {
      onChange({ kind: "image", url: await squareImage(picture) });
    } catch {
      notify.bad({ pose: "failed", title: "Não foi possível abrir esta imagem", description: "Tente uma foto JPG, PNG ou WebP." });
    }
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex items-center gap-3">
        <CollectionArt name="playlist" tracks={tracks} cover={cover} moving className="size-20 rounded-lg shadow-md" />
        <div className="min-w-0 flex-1">{props.children}</div>
      </div>
      <div role="group" aria-label="Capa" className="flex flex-wrap gap-1.5">
        <Kind active={!cover} onClick={() => onChange(undefined)}>
          <LayoutGrid /> Das faixas
        </Kind>
        <Kind active={cover?.kind === "image"} onClick={() => file.current!.click()}>
          <ImagePlus /> Foto
        </Kind>
        <Kind active={!!drawing} onClick={() => !drawing && onChange(DEFAULT_DRAWING)}>
          <ParrotIcon /> Papagaio
        </Kind>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void pick(e)} />
      </div>
      {drawing && (
        <>
          <div role="group" aria-label="Pose" className="grid grid-cols-6 gap-2">
            {Object.entries(FIGURES).map(([figure, { label }]) => (
              <button
                key={figure}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={figure === drawing.figure}
                onClick={() => onChange({ ...drawing, figure })}
                className={cn("aspect-square overflow-hidden rounded-lg", ring, figure === drawing.figure && chosen)}
              >
                <Drawing tone={drawing.tone} figure={figure} />
              </button>
            ))}
          </div>
          <div role="group" aria-label="Cor" className="grid grid-cols-8 gap-2">
            {Object.entries(TONES).map(([tone, { label, className }]) => (
              <button
                key={tone}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={tone === drawing.tone}
                onClick={() => onChange({ ...drawing, tone })}
                className={cn("mx-auto aspect-square w-full max-w-9 rounded-full bg-linear-to-br", className, ring, tone === drawing.tone && chosen)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
