import { backend } from "@/lib/backend";
import { notify } from "@/lib/notify";
import type { PendingDownload, Playlist, Track } from "@/lib/types";
import { useCollection } from "./collection";
import { restoreHidden, restorePending, useLibrary } from "./library";
import { careChanged, restoreCare, savedCare, useCare } from "./pet-care";
import type { SavedCare } from "./pet-care";
import { usePlayer } from "./player";
import type { SavedPlayer } from "./player";
import { usePreferences } from "./preferences";

interface SavedState {
  version: 1;
  favorites: Track[];
  playlists: Playlist[];
  /** Order of the library. Missing in older files. */
  order?: string[];
  player: SavedPlayer;
  /** Missing in files from before the parrot had to be fed. */
  pet?: SavedCare;
  /** Ids taken out of the library. Missing in older files. */
  hidden?: string[];
  /** Downloads that did not finish. Missing in older files. */
  pending?: PendingDownload[];
}

function snapshot(): SavedState {
  const { favorites, playlists, order } = useCollection.getState();
  const { items, index, repeat, shuffled } = usePlayer.getState();
  return {
    version: 1,
    favorites,
    playlists,
    order,
    player: { items, index, repeat, shuffled },
    pet: savedCare(),
    hidden: useLibrary.getState().hidden,
    pending: useLibrary.getState().pending,
  };
}

/** Restores the previous session and then saves every relevant change. */
export async function initPersistence() {
  // If loading fails nothing is saved either, so good data is not overwritten.
  const saved = (await backend.loadState()) as SavedState | null;
  if (saved) {
    useCollection.setState({ favorites: saved.favorites, playlists: saved.playlists, order: saved.order ?? [] });
    if (usePreferences.getState().restoreQueue) usePlayer.getState().restore(saved.player);
    if (saved.pet) restoreCare(saved.pet);
    if (saved.hidden) restoreHidden(saved.hidden);
    if (saved.pending) restorePending(saved.pending);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      backend
        .saveState(snapshot())
        .catch((error) =>
          notify.bad({ pose: "failed", title: "Não foi possível salvar seus dados", description: String(error) }),
        );
    }, 400);
  };
  useCollection.subscribe(schedule);
  useLibrary.subscribe((now, before) => {
    if (now.hidden !== before.hidden || now.pending !== before.pending) schedule();
  });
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
