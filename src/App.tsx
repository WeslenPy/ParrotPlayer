import { useEffect } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { MiniPlayer } from "@/components/mini-player";
import { NowPlaying } from "@/components/now-playing";
import { Pet } from "@/components/pet/pet";
import { PlayerBar } from "@/components/player-bar";
import { PlaylistDialog } from "@/components/playlist-dialog";
import { QueueSheet } from "@/components/queue-sheet";
import { Sidebar } from "@/components/sidebar";
import { SidePanel } from "@/components/side-panel";
import { TopBar } from "@/components/top-bar";
import { TrackSheet } from "@/components/track-sheet";
import { Toaster } from "@/components/ui/sonner";
import { useBackButton } from "@/hooks/use-back-button";
import { useCompact } from "@/hooks/use-compact";
import { useMediaControls } from "@/hooks/use-media-controls";
import { notify } from "@/lib/notify";
import { hideSplashAfter } from "@/lib/splash";
import { cn } from "@/lib/utils";
import { useCache } from "@/stores/cache";
import { resumeDownloads, useLibrary } from "@/stores/library";
import { continuePlayback, initPersistence } from "@/stores/persistence";
import { startPet, usePet } from "@/stores/pet";
import { currentTrack, usePlayer } from "@/stores/player";
import { usePreferences } from "@/stores/preferences";
import { useUi } from "@/stores/ui";
import { useUpdates } from "@/stores/updates";
import { DiscoverView } from "@/views/discover";
import { DownloadsView } from "@/views/downloads";
import { FavoritesView } from "@/views/favorites";
import { LibraryView } from "@/views/library";
import { PetView } from "@/views/pet";
import { PlaylistView } from "@/views/playlist";
import { PlaylistsView } from "@/views/playlists";
import { RadioView } from "@/views/radio";
import { SettingsView } from "@/views/settings";

// Runs once per page load, outside React, so StrictMode does not repeat it.
const loading = Promise.all([
  useLibrary.getState().init(),
  useCache.getState().init(),
  initPersistence(),
]);
// Later than the restored session, which the parrot must not react to.
const shown = hideSplashAfter(loading).then(() => usePet.setState({ ready: true }));
void Promise.all([loading, shown]).then(continuePlayback, () => {});
void shown.then(() => useUpdates.getState().init()).catch(console.error);
loading.then(resumeDownloads).catch((error) =>
  notify.bad({
    pose: "failed",
    title: "Não foi possível carregar seus dados",
    description: String(error),
    duration: Infinity,
  }),
);

function CurrentView() {
  const view = useUi((s) => s.view);
  switch (view.name) {
    case "discover":
      return <DiscoverView />;
    case "radio":
      return <RadioView />;
    case "library":
      return <LibraryView />;
    case "downloads":
      return <DownloadsView />;
    case "favorites":
      return <FavoritesView />;
    case "playlists":
      return <PlaylistsView />;
    case "pet":
      return <PetView />;
    case "settings":
      return <SettingsView />;
    case "playlist":
      return <PlaylistView key={view.id} id={view.id} />;
  }
}

/** On phones the full-screen player covers the app and has the parrot inside. */
function AppPet() {
  const shown = usePreferences((s) => s.pet);
  const ready = usePet((s) => s.ready);
  const hasTrack = usePlayer((s) => currentTrack(s) !== undefined);
  const playerOpen = useUi((s) => s.playerOpen);
  // Its own screen has it too, larger.
  const visiting = useUi((s) => s.view.name === "pet");
  const compact = useCompact();
  const away = useUi((s) => s.petAway);
  const covered = visiting || away || (compact && playerOpen && hasTrack);
  // Turned off, it stays until the end of its last scene.
  const dying = usePet((s) => s.reaction === "death");
  const active = ready && (shown || dying);
  useEffect(() => (active ? startPet() : undefined), [active]);
  return active && !covered ? <Pet /> : null;
}

export default function App() {
  useMediaControls();
  useBackButton();
  const compact = useCompact();
  const main = (
    <main className={cn(
        "flex min-h-0 min-w-0 flex-1 flex-col",
        !compact && "overflow-hidden rounded-lg bg-card",
      )}>
      <CurrentView />
    </main>
  );
  return (
    <>
      {compact ? (
        <div className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto_auto] rail:grid-cols-[auto_minmax(0,1fr)] rail:grid-rows-[minmax(0,1fr)_auto]">
          {main}
          <MiniPlayer />
          <BottomNav />
        </div>
      ) : (
        <div className="flex h-full flex-col">
          <TopBar />
          <div className="flex min-h-0 flex-1 gap-2 px-2">
            <Sidebar />
            {main}
            <SidePanel />
          </div>
          <PlayerBar />
        </div>
      )}
      {compact && <NowPlaying />}
      {compact && <QueueSheet />}
      <TrackSheet />
      <PlaylistDialog />
      <AppPet />
      <Toaster position={compact ? "top-center" : "top-right"} />
    </>
  );
}
