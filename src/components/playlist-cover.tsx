import { Parrot } from "@/components/pet/parrot";
import type { PlaylistCover } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Look } from "@/pet/habits";
import { useOutfit } from "@/stores/pet-care";

/** Their ids are saved with the playlists. */
export const TONES: Record<string, { label: string; className: string }> = {
  orange: { label: "Laranja", className: "from-amber-400 to-orange-700" },
  red: { label: "Vermelho", className: "from-rose-400 to-red-800" },
  pink: { label: "Rosa", className: "from-pink-300 to-fuchsia-700" },
  purple: { label: "Roxo", className: "from-violet-400 to-purple-900" },
  blue: { label: "Azul", className: "from-sky-400 to-blue-800" },
  teal: { label: "Turquesa", className: "from-cyan-300 to-teal-800" },
  yellow: { label: "Amarelo", className: "from-yellow-200 to-amber-500" },
  night: { label: "Noite", className: "from-slate-500 to-slate-950" },
};

interface Figure {
  label: string;
  look: Look;
  /** Slower and smaller than its dances, not to compete with the page. */
  moving: Look;
}

/** Poses of the parrot, also saved by id. */
export const FIGURES: Record<string, Figure> = {
  listening: {
    label: "Ouvindo",
    look: { body: "still" },
    moving: { body: "sway", head: "nod", beat: 1000 },
  },
  party: {
    label: "Festa",
    look: { body: "still", wings: "up", eyes: "happy", beak: "open", props: "notes" },
    moving: { body: "sway", wings: "pump", eyes: "happy", beak: "sing", props: "notes", beat: 800 },
  },
  cool: {
    label: "Estiloso",
    look: { body: "still", props: "shades" },
    moving: { body: "sway", head: "nod", props: "shades", beat: 1100 },
  },
  love: {
    label: "Apaixonado",
    look: { body: "still", eyes: "happy", props: "heart" },
    moving: { body: "sway", eyes: "happy", props: "heart", beat: 1100 },
  },
  rock: {
    label: "Bravo",
    look: { body: "still", wings: "up", eyes: "angry", beak: "open" },
    moving: { body: "sway", head: "bang", wings: "strum", eyes: "angry", beak: "open", beat: 800 },
  },
  calm: {
    label: "Dormindo",
    look: { body: "sit", eyes: "closed", props: "zzz" },
    moving: { body: "sleep", eyes: "closed", props: "zzz" },
  },
};

export const DEFAULT_DRAWING = { kind: "drawing", tone: "orange", figure: "listening" } as const;

const toneOf = (id: string) => (TONES[id] ?? TONES.orange).className;

/** Background of the page of a playlist with this cover. */
export const coverTone = (cover?: PlaylistCover) =>
  cover?.kind === "drawing" ? toneOf(cover.tone) : undefined;

/** The parrot on a color, dressed as it is now. Fills its parent. */
export function Drawing({ tone, figure, moving }: { tone: string; figure: string; moving?: boolean }) {
  const { look, moving: dance } = FIGURES[figure] ?? FIGURES.listening;
  const outfit = useOutfit();
  return (
    <span className={cn(moving ? "pet-cover" : "pet-thumb", "block size-full overflow-hidden bg-linear-to-br", toneOf(tone))}>
      <Parrot key={figure} look={moving ? dance : look} outfit={outfit} crop="-40 20 600 600" />
    </span>
  );
}

/** A cover chosen by the user. Fills its parent. Many of them moving would be too much. */
export function ChosenCover({ cover, moving }: { cover: PlaylistCover; moving?: boolean }) {
  if (cover.kind === "drawing") return <Drawing tone={cover.tone} figure={cover.figure} moving={moving} />;
  return <img src={cover.url} alt="" draggable={false} className="size-full object-cover" />;
}
