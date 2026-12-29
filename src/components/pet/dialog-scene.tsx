import type { Look } from "@/pet/habits";
import { useBelly, useOutfit } from "@/stores/pet-care";
import { usePreferences } from "@/stores/preferences";
import { Parrot } from "./parrot";
import { Scene } from "./scene";

/** What the parrot does and says. A new key starts its clips from the beginning. */
export interface Cue {
  key: string;
  look: Look;
  line: string;
}

/**
 * The parrot in its forest, at the top of a dialog. Only decoration: what it says
 * must not be needed. Leaves when the height is scarce, as with the keyboard open.
 */
export function DialogScene({ cue }: { cue: Cue }) {
  const shown = usePreferences((s) => s.pet);
  const outfit = useOutfit();
  const belly = useBelly();
  if (!shown) return null;
  return (
    <div aria-hidden className="relative -mx-4 -mt-4 h-40 overflow-hidden rounded-t-xl rail:hidden [@media(max-height:26rem)]:hidden">
      {/* Wider than the dialog, which moves its center, where the bird is, to the left. */}
      <Scene
        className="-ml-[44%] h-full w-[144%]"
        bird={
          <div className="pet-cameo">
            <Parrot key={cue.key} look={cue.look} outfit={outfit} belly={belly} />
          </div>
        }
      />
      <div key={cue.line} className="absolute top-7 right-12 left-[46%] flex animate-in duration-200 fade-in-0 zoom-in-90">
        <p className="relative rounded-2xl bg-popover px-3 py-2 text-sm leading-snug font-medium text-popover-foreground shadow-md">
          <span className="absolute bottom-3 -left-1 size-3 rotate-45 rounded-[2px] bg-popover" />
          <span className="relative">{cue.line}</span>
        </p>
      </div>
    </div>
  );
}
