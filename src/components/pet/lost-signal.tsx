import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Look } from "@/pet/habits";
import { hasInternet, useOnline } from "@/stores/online";
import { useBelly, useOutfit } from "@/stores/pet-care";
import { useUi } from "@/stores/ui";
import { Parrot } from "./parrot";
import "./lost-signal.css";

type SceneName = "search" | "fail" | "fix" | "swear" | "sleep" | "found";

interface Scene {
  look: Look;
  router: "searching" | "off" | "hit" | "smoking" | "on";
  caption: string;
  /** The search lasts at least this, and as long as the answer takes. */
  ms: number;
}

const SCENES: Record<SceneName, Scene> = {
  search: {
    look: { body: "still", head: "up", wings: "hold", props: "antenna" },
    router: "searching",
    caption: "Verificando a internet…",
    ms: 2600,
  },
  fail: {
    look: { body: "sit", head: "droop", eyes: "half", props: "sweat" },
    router: "off",
    caption: "Nada de internet ainda.",
    ms: 2800,
  },
  fix: {
    look: { body: "peck", beak: "bite" },
    router: "hit",
    caption: "Consertando com técnica profissional…",
    ms: 3000,
  },
  swear: {
    look: {
      body: "bounce",
      head: "shake",
      wings: "flap",
      eyes: "angry",
      beak: "open",
      props: "steam rage swear",
      beat: 300,
    },
    router: "smoking",
    caption: "Desculpe o vocabulário dele.",
    ms: 3600,
  },
  sleep: {
    look: { body: "sleep", head: "sleep", eyes: "closed", props: "zzz" },
    router: "off",
    caption: "Um cochilo e ele verifica de novo.",
    ms: 5000,
  },
  found: {
    look: { body: "hop", wings: "up", eyes: "happy", beak: "open", props: "sparkles" },
    router: "on",
    caption: "Voltou! Recarregando…",
    ms: 1700,
  },
};

/** The internet works, so it is the site that does not. */
const NOT_OURS = "Internet tem. O problema é do lado de lá.";

/** What follows a search that found nothing, until the next one. */
const AFTER: Partial<Record<SceneName, SceneName>> = {
  fail: "fix",
  fix: "swear",
  swear: "sleep",
  sleep: "search",
};

/** Each nap is twice as long as the last, not to insist too much. */
const LONGEST_NAP = 40_000;

const Router = () => (
  <svg viewBox="0 0 140 116" className="lost-signal-router">
    <g className="router-ping" fill="none" stroke="#ff8a3d" strokeWidth="4">
      <circle cx="70" cy="88" r="40" />
      <circle cx="70" cy="88" r="40" />
    </g>
    <g className="router-bars">
      <rect x="44" y="44" width="9" height="12" rx="3" />
      <rect x="58" y="35" width="9" height="21" rx="3" />
      <rect x="72" y="26" width="9" height="30" rx="3" />
      <rect x="86" y="17" width="9" height="39" rx="3" />
    </g>
    <path className="router-cross" d="M42 20l18 18M60 20L42 38" fill="none" stroke="#f0355f" strokeWidth="7" strokeLinecap="round" />
    <g className="router-reload">
      <path d="M86-10a19 19 0 1 1-6-14" fill="none" stroke="#2bd97c" strokeWidth="6" strokeLinecap="round" />
      <path d="M84-36v16H68z" fill="#2bd97c" />
    </g>
    <circle className="router-smoke" cx="62" cy="58" r="9" fill="#93a7af" />
    <circle className="router-smoke" cx="80" cy="60" r="12" fill="#93a7af" />
    <g className="router-body">
      <path d="M30 74L18 22M110 74l12-52" stroke="#5b6274" strokeWidth="8" strokeLinecap="round" />
      <path d="M32 108v5M108 108v5" stroke="#3a4050" strokeWidth="10" strokeLinecap="round" />
      <rect x="10" y="68" width="120" height="42" rx="12" fill="#e4e9ef" stroke="#93a0b0" strokeWidth="4" />
      <path d="M24 98h40" stroke="#b4bfcb" strokeWidth="4" strokeLinecap="round" />
      <circle className="router-light router-light-alert" cx="80" cy="86" r="5" />
      <circle className="router-light" cx="97" cy="86" r="5" />
      <circle className="router-light" cx="114" cy="86" r="5" />
    </g>
  </svg>
);

/**
 * The parrot fighting its router while something could not be reached. Its
 * searches are real: they test the internet and call `onCheck`.
 */
export function LostSignal(props: {
  /** Waiting for what `onCheck` asked, or for a request made elsewhere. */
  checking: boolean;
  /** It arrived. The parrot celebrates and calls `onDone`. */
  found: boolean;
  onCheck: () => void;
  onDone: () => void;
}) {
  const { checking, found } = props;
  const [name, setName] = useState<SceneName>("search");
  /** What the last test said; null during it. */
  const [internet, setInternet] = useState<boolean | null>(null);
  /** False until this search has an answer: `internet` may still be the old one. */
  const tested = useRef(false);
  const naps = useRef(0);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const outfit = useOutfit();
  const belly = useBelly();
  const scene = SCENES[name];

  // What happens outside comes first.
  useEffect(() => {
    if (found) setName("found");
    else if (checking) setName("search");
    else setName((now) => (now === "found" ? "search" : now));
  }, [checking, found]);

  useEffect(() => {
    if (name !== "search") return;
    let left = false;
    tested.current = false;
    setInternet(null);
    // Someone may have asked already, as the button does.
    if (!latest.current.checking) latest.current.onCheck();
    const pause = new Promise((done) => setTimeout(done, SCENES.search.ms));
    void Promise.all([hasInternet(), pause]).then(([works]) => {
      if (left) return;
      tested.current = true;
      setInternet(works);
      // The system is sometimes wrong about being offline. This makes the
      // screens fetch again.
      if (works) useOnline.setState({ online: true });
    });
    return () => {
      left = true;
    };
  }, [name]);

  useEffect(() => {
    if (name === "search" && tested.current && internet !== null && !checking && !found) setName("fail");
  }, [name, internet, checking, found]);

  useEffect(() => {
    if (name === "search") return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ms = SCENES[name].ms;
    if (name === "sleep") ms = Math.min(ms * 2 ** naps.current++, LONGEST_NAP);
    if (name === "found" && calm) ms = 0;

    const next = () => {
      if (name === "found") latest.current.onDone();
      // Nobody is looking, so the search can wait.
      else if (name === "sleep" && document.hidden) {
        document.addEventListener("visibilitychange", next, { once: true });
      } else setName(calm && name === "fail" ? "sleep" : AFTER[name]!);
    };
    const timer = setTimeout(next, ms);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", next);
    };
  }, [name]);

  // There is only one parrot, so the one that walks over the app leaves.
  useEffect(() => {
    useUi.setState({ petAway: true });
    return () => useUi.setState({ petAway: false });
  }, []);

  return (
    <div aria-hidden className="flex flex-col items-center gap-3 text-[1rem] rail:text-[0.55rem]">
      <div className="lost-signal" data-router={scene.router} style={{ "--pet-ms": `${scene.ms}ms` } as CSSProperties}>
        <div className="lost-signal-floor" />
        <Router />
        <div className="lost-signal-bird">
          <Parrot key={name} look={scene.look} outfit={outfit} belly={belly} />
        </div>
      </div>
      <p key={name} className="lost-signal-caption text-sm font-medium text-primary">
        {name === "fail" && internet ? NOT_OURS : scene.caption}
      </p>
    </div>
  );
}
