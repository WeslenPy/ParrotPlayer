import { useEffect } from "react";
import { coverUrl } from "@/lib/cover";
import { isAndroid } from "@/lib/platform";
import { currentTrack, usePlayer } from "@/stores/player";

/** Media keys, the system media overlay and in-app keyboard shortcuts. */
export function useMediaControls() {
  const track = usePlayer(currentTrack);
  const playing = usePlayer((s) => s.playing);

  // On Android the playback service owns the media session.
  useEffect(() => {
    if (isAndroid) return;
    const cover = track && coverUrl(track);
    navigator.mediaSession.metadata = track
      ? new MediaMetadata({
          title: track.title,
          artist: track.artist,
          album: track.album ?? "",
          artwork: cover ? [{ src: cover }] : [],
        })
      : null;
    document.title = track ? `${track.title} · ${track.artist}` : "ParrotPlayer";
  }, [track]);

  useEffect(() => {
    if (isAndroid) return;
    navigator.mediaSession.playbackState = playing ? "playing" : "paused";
  }, [playing]);

  useEffect(() => {
    if (isAndroid) return;
    const player = usePlayer.getState;
    const session = navigator.mediaSession;
    session.setActionHandler("play", () => !player().playing && player().toggle());
    session.setActionHandler("pause", () => player().playing && player().toggle());
    session.setActionHandler("nexttrack", () => player().next());
    session.setActionHandler("previoustrack", () => player().previous());
    session.setActionHandler("seekto", (d) => d.seekTime != null && player().seek(d.seekTime));

    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.defaultPrevented || target.closest("input:not([type=range]), [role=menu], [role=dialog]")) return;
      if (event.code === "Space" && !target.closest("button")) player().toggle();
      else if (event.ctrlKey && event.code === "ArrowRight") player().next();
      else if (event.ctrlKey && event.code === "ArrowLeft") player().previous();
      else if (event.code === "KeyM" && !event.ctrlKey) player().toggleMute();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
