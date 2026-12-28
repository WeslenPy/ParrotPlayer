import type { ReactNode } from "react";

/*
 * Clothes, in the coordinates of parrot.tsx. Those of the head are drawn inside
 * it, to move with it. Ids are those of src/pet/wardrobe.ts.
 */

const HATS: Record<string, ReactNode> = {
  cap: (
    <>
      <path d="M124 192C120 94 186 46 258 48c72 2 120 48 124 106-84-24-172-14-258 38z" fill="#2f6fed" />
      <path d="M258 48c-26 26-38 66-40 104" fill="none" stroke="#1d4fb8" strokeWidth="7" />
      <path d="M296 146c74-20 156-8 192 30-42 12-76 0-110-14-28-10-54-14-82-16z" fill="#1d4fb8" />
      <circle cx="258" cy="48" r="13" fill="#1d4fb8" />
    </>
  ),
  beanie: (
    <>
      <path d="M122 180C114 84 180 30 256 32c78 2 126 52 126 118z" fill="#d9425f" />
      <path d="M180 58c-8 30-10 60-8 92M256 34c2 30 2 60 0 94M326 54c10 26 14 50 14 78" fill="none" stroke="#b02c48" strokeWidth="9" strokeLinecap="round" />
      <path d="M116 186c84-50 184-62 270-34" fill="none" stroke="#fff1e6" strokeWidth="38" strokeLinecap="round" />
      <circle cx="254" cy="20" r="32" fill="#fff1e6" />
    </>
  ),
  "top-hat": (
    <>
      <path d="M160 142L138-34c60-26 160-38 216-26l2 172c-68-8-134 4-196 30z" fill="#2b2e40" />
      <path d="M155 104l5 38c62-26 128-38 196-30v-40c-70-6-138 6-201 32z" fill="#d63a52" />
      <path d="M108 172c84-48 200-66 300-42" fill="none" stroke="#2b2e40" strokeWidth="26" strokeLinecap="round" />
      <path d="M164-22l14 104" stroke="#4b5070" strokeWidth="10" strokeLinecap="round" />
    </>
  ),
  crown: (
    <>
      <path d="M144 152L120 14l70 56 48-86 56 78 66-64-4 122c-74-10-144 4-212 32z" fill="#ffcb3d" stroke="#c98a00" strokeWidth="7" strokeLinejoin="round" />
      <path d="M146 144c68-28 136-40 210-32" fill="none" stroke="#c98a00" strokeWidth="9" />
      <circle cx="194" cy="102" r="12" fill="#e5383b" />
      <circle cx="252" cy="86" r="13" fill="#2f8cf0" />
      <circle cx="312" cy="82" r="12" fill="#2fbf71" />
      <g fill="#fff3c4">
        <circle cx="120" cy="14" r="11" />
        <circle cx="238" cy="-16" r="11" />
        <circle cx="360" cy="-2" r="11" />
      </g>
    </>
  ),
};

const GLASSES: Record<string, ReactNode> = {
  round: (
    <g fill="none" stroke="#7a4a1e" strokeWidth="13" strokeLinecap="round">
      <circle cx="324" cy="226" r="66" fill="#dff3ff" fillOpacity=".25" />
      <path d="M258 220l-46-10M388 210l14-6" />
    </g>
  ),
  shades: (
    <>
      <path d="M254 178h146c6 68-20 104-70 104s-76-38-76-104z" fill="#14161f" stroke="#3f4359" strokeWidth="6" />
      <path d="M254 190l-46-6" stroke="#3f4359" strokeWidth="16" strokeLinecap="round" />
      <path d="M284 198h32l-26 42z" fill="#fff" fillOpacity=".4" />
    </>
  ),
  patch: (
    <>
      <path d="M264 192L150 246M376 184l-24-50" stroke="#14161f" strokeWidth="13" strokeLinecap="round" />
      <path d="M256 186c40-14 88-16 126-6 6 70-16 116-58 118-44 0-68-44-68-112z" fill="#14161f" stroke="#454a63" strokeWidth="5" />
    </>
  ),
};

const COLLARS: Record<string, ReactNode> = {
  bandana: (
    <>
      <path d="M134 430c50 34 122 34 172 2-10 44-34 78-66 104-42-22-82-58-106-106z" fill="#d63a3a" />
      <path d="M100 398c40 58 184 68 238-10" fill="none" stroke="#d63a3a" strokeWidth="30" strokeLinecap="round" />
      <g fill="#ffe3d6">
        <circle cx="176" cy="462" r="7" />
        <circle cx="222" cy="470" r="7" />
        <circle cx="266" cy="460" r="7" />
        <circle cx="238" cy="502" r="7" />
      </g>
    </>
  ),
  bow: (
    <>
      <path d="M102 402c40 52 182 62 236-10" fill="none" stroke="#5a3fc0" strokeWidth="13" strokeLinecap="round" />
      <path d="M256 442l-66-34c-10 22-10 48-2 72zM256 442l66-40c12 20 14 46 8 70z" fill="#7d5cff" stroke="#5a3fc0" strokeWidth="6" strokeLinejoin="round" />
      <circle cx="256" cy="441" r="17" fill="#5a3fc0" />
    </>
  ),
  scarf: (
    <>
      <path d="M236 438l50-8 14 108-52 6z" fill="#e8842c" />
      <path d="M248 544l-2 18M266 542l0 18M284 540l2 18" stroke="#e8842c" strokeWidth="9" strokeLinecap="round" />
      <path d="M242 482l50-6M246 512l50-6" stroke="#fff1e6" strokeWidth="11" />
      <path d="M100 400c40 60 186 70 240-12" fill="none" stroke="#f59a3e" strokeWidth="46" strokeLinecap="round" />
      <path d="M140 418l-10 36M196 436l-2 40M258 432l10 38M310 404l22 30" stroke="#fff1e6" strokeWidth="11" />
    </>
  ),
  chain: (
    <>
      <path d="M104 402c36 96 200 104 234-10" fill="none" stroke="#c98a00" strokeWidth="19" strokeLinecap="round" />
      <path d="M104 402c36 96 200 104 234-10" fill="none" stroke="#ffcb3d" strokeWidth="12" strokeLinecap="round" strokeDasharray="13 9" />
      <circle cx="224" cy="492" r="31" fill="#ffcb3d" stroke="#c98a00" strokeWidth="7" />
      <path d="M218 506v-30l18-5v28" fill="none" stroke="#7a4b00" strokeWidth="6" />
      <circle cx="212" cy="506" r="7" fill="#7a4b00" />
      <circle cx="230" cy="500" r="7" fill="#7a4b00" />
    </>
  ),
};

const PATCHES: Record<string, ReactNode> = {
  plaid: (
    <path d="M268 499v54M288 499v60M308 499v54M247 514h82M249 534h78" stroke="#ffe3d6" strokeOpacity=".65" strokeWidth="6" />
  ),
  starry: (
    <path d="M270 506l4 9 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1zM305 520l3 8 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z" fill="#ffd43b" />
  ),
};

export const Hat = ({ id }: { id: string }) => <g className="pet-worn-head">{HATS[id]}</g>;
export const Glasses = ({ id }: { id: string }) => <g className="pet-worn-eyes">{GLASSES[id]}</g>;
export const Collar = ({ id }: { id: string }) => <g>{COLLARS[id]}</g>;
export const PocketPattern = ({ id }: { id: string }) => <>{PATCHES[id]}</>;
