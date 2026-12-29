import { backend } from "@/lib/backend";
import { notify } from "@/lib/notify";
import { isAndroid } from "@/lib/platform";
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
  /** Only while the app restarts to be updated. */
  resume?: Resume;
}

interface Resume {
  /** In ms since 1970. */
  at: number;
  playing: boolean;
  position: number;
}

/** After this the user is not waiting for the update anymore. */
const RESUME_WITHIN = 10 * 60_000;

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

let timer: ReturnType<typeof setTimeout> | undefined;
let shouldPlay = false;

/** Saves without waiting for more changes. */
export function saveNow() {
  clearTimeout(timer);
  return backend.saveState(snapshot());
}

/** Lets the next session go on from this exact point, whatever the preferences. */
export function saveForRestart() {
  clearTimeout(timer);
  const { playing, loading, position } = usePlayer.getState();
  const resume: Resume = { at: Date.now(), playing: playing || loading, position };
  return backend.saveState({ ...snapshot(), resume });
}

/** Plays again what an update interrupted. On Android it is the user who reopens the app. */
export function continuePlayback() {
  if (!shouldPlay) return;
  shouldPlay = false;
  const { playing, loading, toggle } = usePlayer.getState();
  if (!playing && !loading && !isAndroid) toggle();
}

/** Restores the previous session and then saves every relevant change. */
export async function initPersistence() {
  // If loading fails nothing is saved either, so good data is not overwritten.
  const saved = (await backend.loadState()) as SavedState | null;
  if (saved) {
    useCollection.setState({ favorites: saved.favorites, playlists: saved.playlists, order: saved.order ?? [] });
    const { resume } = saved;
    const resuming = resume && Math.abs(Date.now() - resume.at) < RESUME_WITHIN;
    if (resuming) usePlayer.getState().restore(saved.player, resume.position);
    else if (usePreferences.getState().restoreQueue) usePlayer.getState().restore(saved.player);
    shouldPlay = !!resuming && resume.playing;
    if (saved.pet) restoreCare(saved.pet);
    if (saved.hidden) restoreHidden(saved.hidden);
    if (saved.pending) restorePending(saved.pending);
  }

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      saveNow().catch((error) =>
        notify.bad({ pose: "failed", title: "Não foi possível salvar seus dados", description: String(error) }),
      );
    }, 400);
  };
  // Takes the mark of the update out of the file.
  if (saved?.resume) schedule();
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
