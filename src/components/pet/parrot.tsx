import type { Look } from "@/pet/habits";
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
      <g className="pet-prop pet-prop-question pet-readable" fill="none" stroke="#ffb81c" strokeWidth="24" strokeLinecap="round">
        <path d="M404 30c4-44 78-46 78 4 0 34-38 32-38 66M444 138v1" />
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
      <g className="pet-prop pet-prop-disc">
        <circle cx="225" cy="-26" r="84" fill="#20232f" stroke="#7d8597" strokeWidth="6" />
        <circle cx="225" cy="-26" r="56" fill="none" stroke="#4a5063" strokeWidth="6" />
        <circle cx="225" cy="-26" r="30" fill="#ff6a2b" />
        <circle cx="225" cy="-26" r="7" fill="#fff" />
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

function Head() {
  return (
    <g className="pet-head">
      <path className="pet-crest pet-crest-1" d="M196 150C150 128 112 88 104 40c52 6 94 32 118 74z" fill="#ffd43b" />
      <path className="pet-crest pet-crest-2" d="M150 196C104 186 66 158 48 116c50-6 96 8 130 40z" fill="#ffd43b" />
      <path className="pet-jaw" d="M338 322c38-6 62 8 70 40-30 18-66 8-84-18z" fill="#3a3d52" />
      <path
        className="pet-beak"
        d="M340 158c84-14 134 40 126 118-4 42-22 74-46 90-4-42-26-66-80-68z"
        fill="#1b1d2a"
      />
      <path
        d="M88 300v-32c0-92 70-160 160-160 78 0 132 52 132 122 0 68-37 94-43 146-8 42-52 62-109 62-84 0-140-56-140-138z"
        fill="#12b886"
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
        fill="#0fa477"
      />
      <path
        className="pet-lid pet-lid-angry"
        d="M262 172l100 38"
        stroke="#0b6b50"
        strokeWidth="24"
        strokeLinecap="round"
      />
      <g className="pet-phones">
        <path d="M186 270C176 190 196 120 250 92" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" />
        <rect x="124" y="222" width="124" height="148" rx="58" fill="#fff" />
        <rect x="152" y="252" width="68" height="88" rx="34" fill="#1b1d2a" />
      </g>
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
    </g>
  );
}

/** The parrot of public/icon.svg with a whole body, facing right. */
export function Parrot({ look }: { look: Look }) {
  return (
    <svg
      className="pet-parrot"
      viewBox="0 0 512 640"
      data-body={look.body}
      data-head={look.head}
      data-wings={look.wings}
      data-eyes={look.eyes}
      data-beak={look.beak}
      data-phones={look.phones}
      data-props={look.props}
    >
      <g className="pet-feet" fill="none" stroke="#ff8a3d" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round">
        <path className="pet-foot pet-foot-far" d="M258 562v58M232 630l26-14 38 14M258 616l12 14" />
        <path className="pet-foot pet-foot-near" d="M186 562v58M160 630l26-14 38 14M186 616l12 14" />
      </g>
      <g className="pet-body">
        <g className="pet-tail">
          <path d="M128 470L44 598c-8 24 18 34 36 18l106-76z" fill="#e8264f" />
          <path d="M138 480L86 612c-4 24 22 30 38 12l72-88z" fill="#ff6a2b" />
        </g>
        <path
          className="pet-wing pet-wing-far"
          d="M302 384c52-4 84 34 78 92-2 30-14 56-32 74-38-22-66-72-70-122z"
          fill="#0a8462"
        />
        <path d="M112 330C84 420 94 588 222 588c116 0 142-108 108-228z" fill="#12b886" />
        <path d="M262 400c52 8 76 62 60 112-14 44-48 66-84 66-34-44-40-138 24-178z" fill="#7fe0ba" />
        <Head />
        <Boxes />
        <g className="pet-wing pet-wing-near">
          <path d="M122 384c48-22 104 6 108 62 4 52-28 92-78 116-44-32-68-128-30-178z" fill="#0b8f6a" />
          <path d="M116 470c10 38 22 66 36 92 28-14 48-32 62-54-34 8-70-4-98-38z" fill="#ffb81c" />
        </g>
        <g className="pet-prop pet-prop-tucked">
          <g className="pet-tucked">
            <Note className="" color="#ffb81c" />
          </g>
        </g>
        <HeldProps />
      </g>
      <Symbols />
    </svg>
  );
}
