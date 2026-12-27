import { toast } from "sonner";
import { backend } from "@/lib/backend";
import type { Playlist, Track } from "@/lib/types";
import { useCollection } from "./collection";
import { usePlayer } from "./player";
import type { SavedPlayer } from "./player";
import { usePreferences } from "./preferences";

interface SavedState {
  version: 1;
  favorites: Track[];
  playlists: Playlist[];
  player: SavedPlayer;
}

function snapshot(): SavedState {
  const { favorites, playlists } = useCollection.getState();
  const { items, index, repeat, shuffled } = usePlayer.getState();
  return { version: 1, favorites, playlists, player: { items, index, repeat, shuffled } };
}

/** Restores the previous session and then saves every relevant change. */
export async function initPersistence() {
  // If loading fails nothing is saved either, so good data is not overwritten.
  const saved = (await backend.loadState()) as SavedState | null;
  if (saved) {
    useCollection.setState({ favorites: saved.favorites, playlists: saved.playlists });
    if (usePreferences.getState().restoreQueue) usePlayer.getState().restore(saved.player);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      backend
        .saveState(snapshot())
        .catch((error) =>
          toast.error("Não foi possível salvar suas playlists", { description: String(error) }),
        );
    }, 400);
  };
  useCollection.subscribe(schedule);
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
