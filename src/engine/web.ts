import type Hls from "hls.js";
import { fileUrl } from "@/lib/backend";
import type { Engine, EngineEvents } from "./types";

/** Plays through an `<audio>` element: desktop and browser. */
export function createWebEngine(events: EngineEvents): Engine {
  const audio = new Audio();
  audio.preload = "auto";
  let loaded = false;
  let lastPosition = 0;
  let hls: Hls | null = null;
  /** Tells a load apart from the ones that replaced it. */
  let generation = 0;

  audio.addEventListener("playing", events.onPlaying);
  audio.addEventListener("pause", events.onPaused);
  audio.addEventListener("waiting", () => events.onLoading(true));
  audio.addEventListener("canplay", () => events.onLoading(false));
  audio.addEventListener("durationchange", () => {
    if (Number.isFinite(audio.duration)) events.onDuration(audio.duration);
  });
  audio.addEventListener("timeupdate", () => {
    if (!loaded) return;
    // Live streams may emit "waiting" without a later "canplay"; an advancing
    // clock is the reliable sign that audio is flowing.
    if (audio.currentTime > lastPosition) events.onLoading(false);
    lastPosition = audio.currentTime;
    events.onPosition(audio.currentTime);
  });
  audio.addEventListener("ended", events.onEnded);
  audio.addEventListener("error", () => loaded && events.onError());

  function play() {
    audio.play().catch((error: unknown) => {
      // AbortError: another track was chosen first. Load failures are reported
      // by the "error" event.
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        events.onLoading(false);
        events.onPaused();
      }
    });
  }

  async function loadHls(url: string) {
    const mine = generation;
    const { default: Hls } = await import("hls.js");
    if (mine !== generation) return;
    if (!Hls.isSupported()) {
      audio.src = url;
      return play();
    }
    // A worker would need a looser content security policy.
    hls = new Hls({ enableWorker: false, startPosition: lastPosition || -1 });
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (data.fatal && mine === generation) events.onError();
    });
    hls.loadSource(url);
    hls.attachMedia(audio);
    play();
  }

  function release() {
    generation++;
    hls?.destroy();
    hls = null;
  }

  return {
    load({ source }, startAt) {
      release();
      loaded = true;
      lastPosition = startAt;
      if ("url" in source && source.hls) {
        void loadHls(source.url).catch(events.onError);
        return;
      }
      audio.src = "path" in source ? fileUrl(source.path) : source.url;
      if (startAt > 0) audio.currentTime = startAt;
      play();
    },
    // The interface is always alive here, so it handles "ended" itself.
    setNext: () => {},
    play,
    pause: () => audio.pause(),
    stop() {
      loaded = false;
      release();
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    },
    seek(seconds) {
      lastPosition = seconds;
      audio.currentTime = seconds;
    },
    setVolume(volume) {
      audio.volume = volume;
    },
    setMuted(muted) {
      audio.muted = muted;
    },
  };
}
