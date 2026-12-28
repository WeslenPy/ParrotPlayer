import type { CSSProperties } from "react";
import { FOODS } from "@/pet/care";
import type { Look } from "@/pet/habits";
import { PLAIN, colorsOf } from "@/pet/wardrobe";
import type { Outfit } from "@/pet/wardrobe";
import { Collar, Glasses, Hat, PocketPattern } from "./accessories";
import { FoodDrawing } from "./foods";
import "./pet.css";

const Note = ({ className, color }: { className: string; color: string }) => (
  <g className={`pet-note ${className}`} fill={color}>
    <ellipse cx="452" cy="302" rx="27" ry="21" />
    <path d="M463 302V206c8 30 50 30 45 72-9-21-21-25-30-28v52z" />
  </g>
);

const HEART =
  "M440 190c-50-34-74-62-66-94 8-30 48-34 66-4 18-30 58-26 66 4 8 32-16 60-66 94z";
const STAR = "M0-30l8 21 22 1-17 14 6 22-19-12-19 12 6-22-17-14 22-1z";

/** As angry as the rest of it; see pet.css. */
const reddened = (color: string) => `color-mix(in oklab, #e5383b var(--pet-rage), ${color})`;

/** What it says when it is pulled by the tail, one after the other. */
const SWEARING = ["#@$%&!", "%&*#!!", "$@!#*&"];

/** Held at the tip of the far wing. */
function HeldProps() {
  return (
    <>
      <g className="pet-prop pet-prop-antenna" fill="none" stroke="currentColor" strokeWidth="13" strokeLinecap="round">
        <path d="M462 452L492 268M456 330l70 12M462 290l56 10" />
        <path className="pet-waves" d="M456 236c14-26 60-34 82-8M436 204c30-46 106-56 138-8" stroke="#ff8a3d" />
      </g>
    </>
  );
}

/** Symbols beside the head. Written ones are never shown mirrored. */
function Symbols() {
  return (
    <>
      <g className="pet-prop pet-prop-notes">
        <Note className="pet-note-1" color="#ffb81c" />
        <Note className="pet-note-2" color="#12b886" />
        <Note className="pet-note-3" color="#ff6a2b" />
      </g>
      <path className="pet-prop pet-prop-heart" d={HEART} fill="#f0355f" />
      <g className="pet-prop pet-prop-broken" fill="#f0355f">
        <path className="pet-half-left" d="M440 190c-50-34-74-62-66-94 8-30 48-34 66-4l-16 32 26 22z" />
        <path className="pet-half-right" d="M440 190l10-44-26-22 16-32c18-30 58-26 66 4 8 32-16 60-66 94z" />
      </g>
      <g
        className="pet-prop pet-prop-zzz pet-readable"
        fill="none"
        stroke="#6aa9ff"
        strokeWidth="14"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path className="pet-z pet-z-1" d="M392 190h40l-40 44h40" />
        <path className="pet-z pet-z-2" d="M440 112h50l-50 54h50" />
        <path className="pet-z pet-z-3" d="M492 20h60l-60 64h60" />
      </g>
      <g className="pet-prop pet-prop-question pet-readable">
        <path
          className="pet-question"
          d="M196-104c4-50 90-52 90 4 0 40-44 36-44 76M242 16v1"
          fill="none"
          stroke="#ffb81c"
          strokeWidth="28"
          strokeLinecap="round"
        />
      </g>
      <path
        className="pet-prop pet-prop-bang"
        d="M440 10v84M440 136v1"
        stroke="#f0355f"
        strokeWidth="28"
        strokeLinecap="round"
      />
      <path className="pet-prop pet-prop-sweat" d="M410 60c24 34 34 50 34 66a34 34 0 0 1-68 0c0-16 10-32 34-66z" fill="#59b7ff" />
      <g className="pet-prop pet-prop-stars" fill="#ffd43b" stroke="#c98a00" strokeWidth="4">
        {[0, 1, 2].map((n) => (
          <g key={n} className={`pet-star pet-star-${n}`}>
            <path d={STAR} />
          </g>
        ))}
      </g>
      <g className="pet-prop pet-prop-steam" fill="none" stroke="currentColor" strokeOpacity=".6" strokeWidth="20" strokeLinecap="round">
        <path d="M60 60c-34-6-34-44-4-48M330 50c34-8 32-46 2-50" />
      </g>
      <g className="pet-prop pet-prop-sparkles" fill="#ffc31f">
        <path d="M456 60l12 34 34 12-34 12-12 34-12-34-34-12 34-12zM30 210l9 25 25 9-25 9-9 25-9-25-25-9 25-9zM400-50l9 25 25 9-25 9-9 25-9-25-25-9 25-9z" />
      </g>
      <g className="pet-prop pet-prop-ghost">
        <g className="pet-ghost">
          <ellipse cx="256" cy="150" rx="70" ry="18" fill="none" stroke="#ffc31f" strokeWidth="13" />
          <path d="M150 300l-62-34c-4 44 16 76 58 88zM362 300l62-34c4 44-16 76-58 88z" fill="#dff3ff" stroke="#8fb4c9" strokeWidth="6" />
          <path
            d="M148 470V300c0-66 46-112 108-112s108 46 108 112v170l-36-28-36 28-36-28-36 28-36-28z"
            fill="#f2faff"
            stroke="#8fb4c9"
            strokeWidth="6"
          />
          <path d="M212 286c10 12 26 12 36 0M284 286c10 12 26 12 36 0" fill="none" stroke="#1b1d2a" strokeWidth="10" strokeLinecap="round" />
          <path d="M244 312h44l-22 34z" fill="#4a4e6b" />
        </g>
      </g>
      <g className="pet-prop pet-prop-disc">
        <circle cx="225" cy="-26" r="84" fill="#20232f" stroke="#7d8597" strokeWidth="6" />
        <circle cx="225" cy="-26" r="56" fill="none" stroke="#4a5063" strokeWidth="6" />
        <circle cx="225" cy="-26" r="30" fill="#ff6a2b" />
        <circle cx="225" cy="-26" r="7" fill="#fff" />
      </g>
      <g className="pet-prop pet-prop-balloon">
        <g className="pet-balloon">
          <path d="M392-96h150c26 0 44 18 44 44v84c0 26-18 44-44 44h-68l-50 42 6-42h-38c-26 0-44-18-44-44v-84c0-26 18-44 44-44z" fill="#fff" stroke="#93a7af" strokeWidth="7" strokeLinejoin="round" />
          <g transform="translate(467 -8)">
            <FoodDrawing food="apple" />
          </g>
        </g>
      </g>
      <g className="pet-prop pet-prop-swear">
        <g className="pet-swear">
          <path
            d="M188-162h284c24 0 40 16 40 40v74c0 24-16 40-40 40h-36l10 58-70-58H188c-24 0-40-16-40-40v-74c0-24 16-40 40-40z"
            fill="#fff"
            stroke="#e5383b"
            strokeWidth="12"
            strokeLinejoin="round"
          />
          <g className="pet-swear-words" fontFamily="inherit" fontSize="78" fontWeight="900" textAnchor="middle">
            {SWEARING.map((word, n) => (
              <text key={word} x="330" y="-57" textLength="304" lengthAdjust="spacingAndGlyphs" className={`pet-swear-${n}`}>
                {[...word].map((symbol, i) => (
                  <tspan key={i} fill={i % 2 ? "#e5383b" : "#1b1d2a"}>
                    {symbol}
                  </tspan>
                ))}
              </text>
            ))}
          </g>
        </g>
      </g>
      <g className="pet-prop pet-prop-treat" fill="#ffb81c">
        <g className="pet-treat">
          <Note className="" color="#ffb81c" />
        </g>
      </g>
    </>
  );
}

function Boxes() {
  return (
    <>
      <g className="pet-prop pet-prop-box">
        <path d="M290 430h160v130H290z" fill="#c98d52" />
        <path d="M290 430h160v32H290z" fill="#a9713b" />
        <path d="M356 430h28v60h-28z" fill="#f1d9b5" />
      </g>
      <g className="pet-prop pet-prop-dropped">
        <g className="pet-dropped">
          <path d="M370 500h150v128H370z" fill="#c98d52" />
          <path d="M370 500h150v30H370z" fill="#a9713b" />
          <path d="M432 500h26v56h-26z" fill="#f1d9b5" />
        </g>
      </g>
      <g className="pet-prop pet-prop-gift">
        <g className="pet-rising">
          <Note className="" color="#ffb81c" />
        </g>
        <path d="M372 520l-44-32M520 520l44-32" stroke="#a9713b" strokeWidth="16" strokeLinecap="round" />
        <path d="M370 512h152v118H370z" fill="#c98d52" />
        <path d="M370 512h152v18H370z" fill="#8a5a2c" />
      </g>
    </>
  );
}

/** Outlined, to show against light panels when they are off the head. */
const Phones = () => (
  <>
    <g className="pet-band-outline" fill="none" strokeLinecap="round">
      <path d="M186 270C176 190 196 120 250 92" strokeWidth="46" />
      <rect x="124" y="222" width="124" height="148" rx="58" strokeWidth="12" />
    </g>
    <path className="pet-band" d="M186 270C176 190 196 120 250 92" fill="none" strokeWidth="34" strokeLinecap="round" />
    <rect className="pet-band-cup" x="124" y="222" width="124" height="148" rx="58" />
    <rect className="pet-pad" x="152" y="252" width="68" height="88" rx="34" />
  </>
);

function Head({ outfit }: { outfit: Outfit }) {
  return (
    <g className="pet-head">
      <path className="pet-crest pet-crest-1" d="M196 150C150 128 112 88 104 40c52 6 94 32 118 74z" />
      <path className="pet-crest pet-crest-2" d="M150 196C104 186 66 158 48 116c50-6 96 8 130 40z" />
      <path className="pet-jaw" d="M338 322c38-6 62 8 70 40-30 18-66 8-84-18z" fill="#3a3d52" />
      <path
        className="pet-beak"
        d="M340 158c84-14 134 40 126 118-4 42-22 74-46 90-4-42-26-66-80-68z"
        fill="#1b1d2a"
      />
      <path
        d="M88 300v-32c0-92 70-160 160-160 78 0 132 52 132 122 0 68-37 94-43 146-8 42-52 62-109 62-84 0-140-56-140-138z"
        className="pet-plumage"
      />
      <path
        d="M296 160c50 0 84 30 84 72 0 40-24 62-58 62-38 0-66-30-66-68 0-38 16-66 40-66z"
        fill="#fff"
      />
      <g className="pet-eye">
        <g className="pet-gaze">
          <g className="pet-pupil">
            <circle cx="322" cy="222" r="25" fill="#1b1d2a" />
            <circle cx="331" cy="213" r="8" fill="#fff" />
          </g>
        </g>
      </g>
      <path
        className="pet-lid pet-lid-closed"
        d="M290 222c18 20 46 20 64 0"
        fill="none"
        stroke="#1b1d2a"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        className="pet-lid pet-lid-happy"
        d="M290 236c12-30 52-30 64 0"
        fill="none"
        stroke="#1b1d2a"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        className="pet-lid pet-lid-dizzy"
        d="M300 200l44 44M344 200l-44 44"
        stroke="#1b1d2a"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <path
        className="pet-lid pet-lid-half"
        d="M257 218c2-34 16-58 39-58 48 0 82 28 84 66z"
      />
      <path
        className="pet-lid pet-lid-angry"
        d="M262 172l100 38"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <Glasses id={outfit.eyes} />
      {/* Under the headphones and the hat, like a real strap. */}
      <g className="pet-prop pet-prop-mask">
        <g className="pet-mask">
          <path d="M92 262C140 252 210 236 270 214" fill="none" stroke="#5a3fc0" strokeWidth="20" strokeLinecap="round" />
          <path
            d="M250 214c-2-36 22-58 66-60 46-2 76 14 78 50 2 46-26 86-72 86-44 0-70-36-72-76z"
            fill="#7d5cff"
            stroke="#5a3fc0"
            strokeWidth="9"
          />
          <path d="M286 222c18 22 52 22 72-2M296 238l-9 13M322 244v16M348 236l10 12" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
        </g>
      </g>
      <g className="pet-phones">
        <Phones />
      </g>
      <Hat id={outfit.head} />
      <g className="pet-prop pet-prop-lens">
        <path d="M382 292L452 410" stroke="#ff8a3d" strokeWidth="26" strokeLinecap="round" />
        <circle cx="334" cy="222" r="80" fill="#bfe9ff" fillOpacity=".3" stroke="#e9eef2" strokeWidth="18" />
        <path d="M290 196c8-20 22-30 42-34" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" />
      </g>
      <g className="pet-prop pet-prop-glasses" fill="none" stroke="#c23b22" strokeWidth="13">
        <circle cx="326" cy="224" r="52" fill="#fff" fillOpacity=".25" />
        <path d="M274 218l-40-8M378 214l22-8" strokeLinecap="round" />
      </g>
      <g className="pet-prop pet-prop-shades">
        <path d="M264 184h134c4 60-20 92-64 92s-70-34-70-92z" fill="#14161f" />
        <path d="M264 192l-34-6M288 204h34" stroke="#14161f" strokeWidth="14" strokeLinecap="round" />
        <path d="M290 206l28 0-22 34z" fill="#fff" fillOpacity=".35" />
      </g>
      <g className="pet-prop pet-prop-ill">
        <path d="M424 330l96-34" stroke="#e9f3f7" strokeWidth="24" strokeLinecap="round" />
        <path d="M424 330l68-24" stroke="#e5383b" strokeWidth="9" strokeLinecap="round" />
        <path d="M130 128c-6-54 46-92 118-94 76-2 128 34 124 88-2 30-52 34-122 38-72 4-116 0-120-32z" fill="#7cc4f5" />
        <path d="M150 116c10-34 44-50 82-54" fill="none" stroke="#d9f0ff" strokeWidth="12" strokeLinecap="round" />
        <path d="M214 38c0-30 68-32 70-2z" fill="#e5383b" />
      </g>
      <g className="pet-prop pet-prop-flame">
        <g className="pet-flame">
          <path d="M424 330c60-56 96-14 160-54-12 40 8 60 34 76-44-2-52 34-96 40-46 8-86-18-98-62z" fill="#ff6a2b" />
          <path d="M432 332c44-30 66-4 108-22-8 24 2 34 14 44-28 0-36 18-62 20-30 0-52-18-60-42z" fill="#ffd43b" />
        </g>
      </g>
    </g>
  );
}

/** Hops in front of its feet. */
const AlarmClock = () => (
  <g className="pet-prop pet-prop-alarm">
    <g className="pet-alarm">
      <g className="pet-alarm-waves" fill="none" stroke="#ffb81c" strokeWidth="9" strokeLinecap="round">
        <path d="M398 520l-20-14M392 552h-24M506 520l20-14M512 552h24" />
      </g>
      <path d="M424 606l-12 20M480 606l12 20" stroke="#8e1f26" strokeWidth="13" strokeLinecap="round" />
      <path d="M452 512v-16M438 494h28" stroke="#8e1f26" strokeWidth="9" strokeLinecap="round" />
      <path d="M410 530a24 24 0 0 1 36-22zM494 530a24 24 0 0 0-36-22z" fill="#ffcb3d" stroke="#c98a00" strokeWidth="5" strokeLinejoin="round" />
      <circle cx="452" cy="570" r="48" fill="#e5383b" />
      <circle cx="452" cy="570" r="35" fill="#fff" />
      <g stroke="#1b1d2a" strokeWidth="7" strokeLinecap="round">
        <path className="pet-hand pet-hand-hour" d="M452 570l15 9" />
        <path className="pet-hand pet-hand-minute" d="M452 570v-24" />
      </g>
    </g>
  </g>
);

/** What it is eating, in front of the beak or on the floor. */
const Meal = ({ props = "" }: { props?: string }) => (
  <>
    {FOODS.filter(({ id }) => props.split(" ").includes(id)).map(({ id }) => (
      <g key={id} className={`pet-meal pet-prop-${id}`}>
        <g className="pet-bite">
          <FoodDrawing food={id} />
        </g>
      </g>
    ))}
    <g className="pet-prop pet-prop-crumbs" fill="#e0a45c">
      {[0, 1, 2, 3].map((n) => (
        <circle key={n} className={`pet-crumb pet-crumb-${n}`} cx={452 + n * 22} cy={404 + (n % 2) * 14} r="8" />
      ))}
    </g>
  </>
);

/**
 * The parrot of public/icon.svg with a whole body, facing right. Colors come
 * from src/pet/wardrobe.ts as CSS variables. `crop` is another view box and
 * `belly`, from 0 to 1, how round it is.
 */
export function Parrot(props: { look: Look; outfit?: Outfit; crop?: string; belly?: number }) {
  const { look, outfit = PLAIN, crop = "0 0 512 640", belly = 0 } = props;
  // The first bits show the most, or a full stomach would go unnoticed.
  const round = Math.sqrt(belly);
  const colors = { ...colorsOf(outfit), "--pet-round": round };
  return (
    <svg
      className="pet-parrot"
      viewBox={crop}
      style={{ ...colors, ...(look.beat && { "--pet-beat": `${look.beat}ms` }) } as CSSProperties}
      data-outline={"--pet-outline" in colors || undefined}
      data-feathers={outfit.feathers}
      data-body={look.body}
      data-head={look.head}
      data-wings={look.wings}
      data-eyes={look.eyes}
      data-beak={look.beak}
      data-phones={look.phones}
      data-props={look.props}
      data-weary={look.weary}
    >
      {outfit.feathers === "rainbow" && (
        <linearGradient id="pet-rainbow" gradientUnits="userSpaceOnUse" x1="180" y1="110" x2="240" y2="590">
          <stop offset="0" style={{ stopColor: reddened("#ff4d6d") }} />
          <stop offset=".22" style={{ stopColor: reddened("#ff9f45") }} />
          <stop offset=".42" style={{ stopColor: reddened("#ffd84d") }} />
          <stop offset=".62" style={{ stopColor: reddened("#3ccf7e") }} />
          <stop offset=".82" style={{ stopColor: reddened("#2fa8ff") }} />
          <stop offset="1" style={{ stopColor: reddened("#8a4dff") }} />
        </linearGradient>
      )}
      <g className="pet-bird">
        <g className="pet-feet" fill="none" stroke="#ff8a3d" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round">
          <path className="pet-foot pet-foot-far" d="M258 562v58M232 630l26-14 38 14M258 616l12 14" />
          <path className="pet-foot pet-foot-near" d="M186 562v58M160 630l26-14 38 14M186 616l12 14" />
        </g>
        <g className="pet-body">
          <g className="pet-side-tail">
            <g className="pet-pull">
              <g className="pet-tail">
                {/* Easier to grab than the feathers; only in its own screen. */}
                <path d="M130 500L62 612" className="pet-tail-grip" fill="none" stroke="transparent" strokeWidth="90" strokeLinecap="round" />
                <path d="M128 470L44 598c-8 24 18 34 36 18l106-76z" className="pet-tail-dark" />
                <path d="M138 480L86 612c-4 24 22 30 38 12l72-88z" className="pet-tail-light" />
              </g>
            </g>
          </g>
          <g className="pet-side-far">
            <path
              className="pet-wing pet-wing-far"
              d="M302 384c52-4 84 34 78 92-2 30-14 56-32 74-38-22-66-72-70-122z"
            />
          </g>
          <path d="M112 330C84 420 94 588 222 588c116 0 142-108 108-228z" className="pet-plumage" />
          {/* Sized without a transform, which would also stretch the rainbow. */}
          {belly > 0 && (
            <ellipse className="pet-plumage" cx="215" cy={490 - round * 22} rx={112 + round * 95} ry={92 + round * 40} />
          )}
          <path d="M262 400c52 8 76 62 60 112-14 44-48 66-84 66-34-44-40-138 24-178z" className="pet-belly" />
          <g className="pet-tilt">
            <Head outfit={outfit} />
          </g>
          <Collar id={outfit.neck} />
          <g className="pet-stowed">
            <Phones />
          </g>
          {/* Over the headphones, which slide in and out of it. */}
          <g className="pet-pocket">
            <path d="M246 482h84v36c0 26-18 42-42 42s-42-16-42-42z" className="pet-cloth" />
            <PocketPattern id={outfit.pocket} />
            <path d="M246 482h84v17h-84z" className="pet-hem" />
            <path d="M258 512v8c0 17 12 28 30 28s30-11 30-28v-8" className="pet-stitch" fill="none" strokeWidth="5" strokeDasharray="9 7" />
          </g>
          <Boxes />
          <g className="pet-side-near">
            <g className="pet-wing pet-wing-near">
              <path d="M122 384c48-22 104 6 108 62 4 52-28 92-78 116-44-32-68-128-30-178z" className="pet-coverts" />
              <path d="M116 470c10 38 22 66 36 92 28-14 48-32 62-54-34 8-70-4-98-38z" className="pet-tips" />
            </g>
          </g>
          <g className="pet-prop pet-prop-tucked">
            <g className="pet-tucked">
              <Note className="" color="#ffb81c" />
            </g>
          </g>
          <g className="pet-side-far">
            <HeldProps />
          </g>
        </g>
      </g>
      {/* On the way to the floor, no longer part of the bird. */}
      <g className="pet-fallen">
        <Phones />
      </g>
      <AlarmClock />
      <Meal props={look.props} />
      <Symbols />
    </svg>
  );
}
