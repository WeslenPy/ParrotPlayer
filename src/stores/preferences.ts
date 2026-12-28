import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Provider } from "@/lib/providers";

export type Theme = "dark" | "light";

interface Preferences {
  /** Also read by public/theme.js, before the app loads. */
  theme: Theme;
  /** Site that Descobrir opens with. */
  provider: Provider;
  /** Brings back the queue of the previous session. */
  restoreQueue: boolean;
  /** Looks for new and changed files when the app opens. */
  rescanOnStart: boolean;
  /** Shows the parrot that reacts to what happens in the app. */
  pet: boolean;
  /** Lets it change places by itself. */
  petWanders: boolean;
  /** Lets the sensors of the phone move it. */
  petMotion: boolean;
  /** Shows what is in each food, in the screen of the parrot. */
  petFacts: boolean;
}

/** Choices that only matter to the interface; read synchronously at startup. */
export const usePreferences = create<Preferences>()(
  persist(
    (): Preferences => ({
      theme: "dark",
      provider: "audius",
      restoreQueue: true,
      rescanOnStart: true,
      pet: true,
      petWanders: true,
      petMotion: true,
      petFacts: true,
    }),
    { name: "parrotplayer.preferences" },
  ),
);
