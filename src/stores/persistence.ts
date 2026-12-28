import { toast } from "sonner";
import { backend } from "@/lib/backend";
import type { Playlist, Track } from "@/lib/types";
import { useCollection } from "./collection";
import { careChanged, restoreCare, savedCare, useCare } from "./pet-care";
import type { SavedCare } from "./pet-care";
import { usePlayer } from "./player";
import type { SavedPlayer } from "./player";
import { usePreferences } from "./preferences";

interface SavedState {
  version: 1;
  favorites: Track[];
  playlists: Playlist[];
  player: SavedPlayer;
  /** Missing in files from before the parrot had to be fed. */
  pet?: SavedCare;
}

function snapshot(): SavedState {
  const { favorites, playlists } = useCollection.getState();
  const { items, index, repeat, shuffled } = usePlayer.getState();
  return {
    version: 1,
    favorites,
    playlists,
    player: { items, index, repeat, shuffled },
    pet: savedCare(),
  };
}

/** Restores the previous session and then saves every relevant change. */
export async function initPersistence() {
  // If loading fails nothing is saved either, so good data is not overwritten.
  const saved = (await backend.loadState()) as SavedState | null;
  if (saved) {
    useCollection.setState({ favorites: saved.favorites, playlists: saved.playlists });
    if (usePreferences.getState().restoreQueue) usePlayer.getState().restore(saved.player);
    if (saved.pet) restoreCare(saved.pet);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      backend
        .saveState(snapshot())
        .catch((error) =>
          toast.error("Não foi possível salvar seus dados", { description: String(error) }),
        );
    }, 400);
  };
  useCollection.subscribe(schedule);
  useCare.subscribe((now, before) => {
    if (careChanged(now, before)) schedule();
  });
  usePlayer.subscribe((now, before) => {
    if (
      now.items !== before.items ||
      now.index !== before.index ||
      now.repeat !== before.repeat ||
      now.shuffled !== before.shuffled
    ) {
      schedule();
    }
  });
}
