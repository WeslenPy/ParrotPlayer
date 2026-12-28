import type { ReactNode } from "react";
import type { FoodId } from "@/pet/care";

/** Each around the origin, some 100 units wide. */
const DRAWINGS: Record<FoodId, ReactNode> = {
  seeds: (
    <g fill="#e8c27a" stroke="#8a5a2c" strokeWidth="4">
      {[[-34, 22, -20], [0, 26, 12], [34, 20, 30], [-18, -4, 40], [18, -6, -30], [0, -30, 8]].map(([x, y, turn]) => (
        <path key={`${x},${y}`} d="M0-18c13 8 13 26 0 36-13-10-13-28 0-36z" transform={`translate(${x} ${y}) rotate(${turn})`} />
      ))}
    </g>
  ),
  apple: (
    <>
      <path d="M0-24c-18-16-50-8-50 26 0 32 24 50 38 50 6 0 8-4 12-4s6 4 12 4c14 0 38-18 38-50 0-34-32-42-50-26z" fill="#e5383b" />
      <path d="M-34-4c2-10 8-14 16-16" fill="none" stroke="#ff9c9c" strokeWidth="8" strokeLinecap="round" />
      <path d="M0-22c0-14 4-22 10-28" fill="none" stroke="#6b4226" strokeWidth="8" strokeLinecap="round" />
      <path d="M8-36c10-16 26-18 38-14-6 14-22 20-38 14z" fill="#4caf50" />
    </>
  ),
  cookie: (
    <>
      <circle r="46" fill="#d99a55" stroke="#a9713b" strokeWidth="6" />
      {/* Seeds: chocolate is poison to parrots. */}
      <g fill="#fbe6b4" stroke="#a9713b" strokeWidth="2">
        <circle cx="-18" cy="-16" r="8" />
        <circle cx="16" cy="-20" r="7" />
        <circle cx="22" cy="14" r="8" />
        <circle cx="-8" cy="22" r="7" />
        <circle cx="-28" cy="8" r="5" />
      </g>
    </>
  ),
  mango: (
    <>
      <path d="M-10-42c38-8 62 22 56 52-6 32-40 46-68 34-26-10-32-36-22-56 8-16 16-26 34-30z" fill="#ffb52e" />
      <path d="M-10-42c38-8 62 22 56 52-14-34-34-44-56-52z" fill="#f2603c" fillOpacity=".75" />
      <path d="M-8-40l-6-14" stroke="#6b4226" strokeWidth="8" strokeLinecap="round" />
      <path d="M-14-50c-14-8-28-4-36 6 14 8 28 4 36-6z" fill="#4caf50" />
    </>
  ),
  pepper: (
    <>
      <path d="M-34-22c22-14 50-4 50 22 0 22 8 34 32 40-46 14-84-18-82-62z" fill="#e02424" />
      <path d="M-20-6c0 16 8 28 20 36" fill="none" stroke="#ff8b7b" strokeWidth="7" strokeLinecap="round" />
      <path d="M-40-18c12-14 32-16 46-4-14-2-32 4-46 4zM-24-24c-2-12-10-20-20-22" fill="#3d9a46" stroke="#3d9a46" strokeWidth="6" strokeLinejoin="round" />
    </>
  ),
  banana: (
    <>
      <path d="M-46-14c10 34 50 48 88 16 8 6 10 14 6 22-38 40-104 18-108-32 2-6 8-10 14-6z" fill="#ffd83d" stroke="#d9a514" strokeWidth="4" strokeLinejoin="round" />
      <path d="M-40 0c18 32 52 38 84 16" fill="none" stroke="#e8b723" strokeWidth="6" strokeLinecap="round" />
      <path d="M-52-10l-2-16 12-2 2 14zM42 2l8-4 4 24-6 2z" fill="#6b4226" />
    </>
  ),
  papaya: (
    <>
      <path d="M-46-20c14-26 50-24 72 0 24 26 30 54 14 62-26 14-104 0-86-62z" fill="#f59a2e" stroke="#5f9e3a" strokeWidth="7" />
      <path d="M-24-12c12-12 32-6 42 10 12 18 10 30-2 30-22 2-52-14-40-40z" fill="#e8622c" />
      <g fill="#2b2430">
        <circle cx="-12" cy="-2" r="6" />
        <circle cx="4" cy="-2" r="6" />
        <circle cx="-8" cy="13" r="6" />
        <circle cx="9" cy="12" r="6" />
        <circle cx="10" cy="24" r="5" />
      </g>
    </>
  ),
  grape: (
    <>
      <path d="M0-34c0-10 4-16 10-20" fill="none" stroke="#6b4226" strokeWidth="7" strokeLinecap="round" />
      <path d="M4-38c14-14 32-10 42 0-12 12-30 12-42 0z" fill="#4caf50" />
      <g fill="#7b3fa8" stroke="#55267a" strokeWidth="3">
        {[[-28, -18], [0, -20], [28, -18], [-15, 5], [15, 5], [0, 29]].map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="17" />
        ))}
      </g>
      <g fill="#c79be6">
        <circle cx="-33" cy="-24" r="4" />
        <circle cx="-5" cy="-26" r="4" />
        <circle cx="-20" cy="-1" r="4" />
        <circle cx="-5" cy="23" r="4" />
      </g>
    </>
  ),
  watermelon: (
    <>
      <path d="M-52-18h104c0 32-22 58-52 58s-52-26-52-58z" fill="#3d9a46" />
      <path d="M-43-18h86c0 27-18 48-43 48s-43-21-43-48z" fill="#e6f5cf" />
      <path d="M-37-18h74c0 24-16 42-37 42s-37-18-37-42z" fill="#f0445a" />
      <path d="M-18-8v8M0-8v8M18-8v8M-9 8v7M9 8v7" stroke="#2b2430" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  guava: (
    <>
      <circle cy="4" r="44" fill="#f58a9b" stroke="#a5c84b" strokeWidth="9" />
      <circle cy="4" r="22" fill="#ee6b81" />
      <g fill="#fff0c9">
        {[0, 60, 120, 180, 240, 300].map((turn) => (
          <circle key={turn} cy="-13" r="4" transform={`translate(0 4) rotate(${turn})`} />
        ))}
        <circle cy="4" r="4" />
      </g>
      <path d="M6-40c10-16 26-16 38-12-6 14-22 20-38 12z" fill="#4caf50" />
    </>
  ),
  carrot: (
    <>
      <path d="M22-34c14 8 18 22 12 34L-44 46c-6 2-8-2-6-8L-6-28c8-10 18-12 28-6z" fill="#ff8a2b" />
      <path d="M-12-14l14 10M-24 6l12 9M10 6l-10-7" stroke="#d9661a" strokeWidth="6" strokeLinecap="round" />
      <path d="M22-26c-4-16 0-24 6-28 6 6 6 14 4 22 6-8 14-10 22-8 0 10-8 16-18 18 8 0 14 4 16 10-10 4-20 0-30-14z" fill="#4caf50" />
    </>
  ),
  broccoli: (
    <>
      <path d="M-14 4h28l-2 40c-6 6-18 6-24 0z" fill="#a9cf6e" />
      <path d="M-10 10l-22-14M10 10l22-14" stroke="#a9cf6e" strokeWidth="13" strokeLinecap="round" />
      <g fill="#3f9142">
        <circle cx="-32" cy="-8" r="19" />
        <circle cx="32" cy="-8" r="19" />
        <circle cx="-14" cy="-28" r="21" />
        <circle cx="16" cy="-28" r="21" />
        <circle cy="-6" r="19" />
      </g>
      <g fill="#63b55d">
        <circle cx="-20" cy="-34" r="6" />
        <circle cx="12" cy="-36" r="6" />
        <circle cx="-36" cy="-12" r="5" />
        <circle cx="30" cy="-14" r="5" />
      </g>
    </>
  ),
  kale: (
    <>
      <path d="M0-50c12-4 18 4 18 10 12-2 20 8 16 18 12 4 12 18 4 24 6 12-4 22-14 20-4 10-14 12-24 10-10 2-20 0-24-10-10 2-20-8-14-20-8-6-8-20 4-24-4-10 4-20 16-18 0-6 6-14 18-10z" fill="#2f8f4e" />
      <path d="M0-36v88M0-8l20-14M0-8l-20-14M0 14l22-12M0 14l-22-12" fill="none" stroke="#a8dba0" strokeWidth="6" strokeLinecap="round" />
    </>
  ),
  corn: (
    <>
      <path d="M0-52c18 4 24 30 22 54-2 22-10 36-22 36s-20-14-22-36c-2-24 4-50 22-54z" fill="#ffd23f" />
      <path d="M-18-22h36M-21-6h42M-21 10h42M-8-46v72M8-46v72" stroke="#e0a81c" strokeWidth="4" />
      <path d="M-34-12c-8 34 6 58 34 62-2-24-14-46-34-62zM34-12c8 34-6 58-34 62 2-24 14-46 34-62z" fill="#5cab4a" />
    </>
  ),
  pellets: (
    <g strokeWidth="4">
      {[[-34, 24, "#d98a3a"], [0, 28, "#6fae4a"], [34, 22, "#d9503a"], [-17, 0, "#e8c04a"], [18, -2, "#d98a3a"], [0, -26, "#d9503a"]].map(([x, y, color]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r="15" fill={String(color)} stroke="#7a4a1e" strokeOpacity=".55" />
      ))}
    </g>
  ),
  peanut: (
    <>
      <path d="M-40-34c18-16 38-4 40 12 2 12 10 12 20 14 22 4 34 26 20 42-18 20-44 8-50-10-4-12-12-12-20-16-18-8-24-28-10-42z" fill="#d9a35c" stroke="#99642c" strokeWidth="5" />
      <path d="M-30-22l16 14M-34-6l12-14M10 8l18 18M10 26l18-16" stroke="#99642c" strokeOpacity=".6" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  nut: (
    <>
      <path d="M-46 14c0-34 32-56 66-48 22 6 32 26 24 42-14 30-46 36-70 30-12-4-20-12-20-24z" fill="#7a4a2a" stroke="#4f2d17" strokeWidth="5" />
      <path d="M-28 16c4-22 24-36 50-34 16 2 20 14 14 24-12 20-34 24-50 22-10-2-14-6-14-12z" fill="#f3e3c2" />
      <path d="M-12 14c8-12 20-18 34-18" fill="none" stroke="#d8bd8c" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
  coconut: (
    <>
      <path d="M-50-8h100c0 32-22 54-50 54S-50 24-50-8z" fill="#6b4226" />
      <ellipse cy="-8" rx="50" ry="22" fill="#6b4226" />
      <ellipse cy="-8" rx="43" ry="17" fill="#fffaf0" />
      <ellipse cy="-5" rx="29" ry="10" fill="#dfeaf0" />
      <path d="M-30 22l8 8M-6 30l4 8M22 26l6-8" stroke="#93613a" strokeWidth="5" strokeLinecap="round" />
    </>
  ),
};

export const FoodDrawing = ({ food }: { food: FoodId }) => DRAWINGS[food];

export const FoodIcon = ({ food, className }: { food: FoodId; className?: string }) => (
  <svg viewBox="-60 -60 120 120" className={className} aria-hidden>
    <FoodDrawing food={food} />
  </svg>
);
