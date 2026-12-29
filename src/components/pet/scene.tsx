import type { ReactNode } from "react";
import "./scene.css";

const STARS = [[300, 210], [420, 120], [505, 260], [610, 90], [690, 200], [790, 130], [880, 250], [935, 160], [150, 170], [1060, 220], [560, 170], [360, 300]];

const Tree = ({ x, scale }: { x: number; scale: number }) => (
  <g transform={`translate(${x} 505) scale(${scale})`}>
    <path className="scene-trunk" d="M-10 0C-4-40-8-70-6-110h14c0 40-2 70 6 110z" />
    <g className="scene-near">
      <circle cx="-34" cy="-118" r="38" />
      <circle cx="34" cy="-122" r="42" />
      <circle cy="-156" r="46" />
    </g>
  </g>
);

const Leaf = ({ className }: { className: string }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden>
    <path className="scene-near" d="M4 36C2 14 14 4 37 3c1 23-10 34-33 33z" />
    <path d="M6 34L28 12" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

/**
 * The forest behind the parrot. `children` go over it; `bird` stands on a branch
 * and takes a share of the height, so it fits any window.
 */
export function Scene(props: { sick?: boolean; night?: boolean; bird?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <section
      aria-label="Papagaio"
      data-sick={props.sick || undefined}
      data-night={props.night || undefined}
      data-pet-scene
      className={`pet-scene relative isolate overflow-hidden ${props.className ?? ""}`}
    >
      <div className="pet-scene-art absolute inset-0 -z-10" aria-hidden>
        <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMax slice" className="size-full">
          <g className="scene-stars" fill="#fff">
            {STARS.map(([x, y], i) => (
              <circle key={x} cx={x} cy={y} r={i % 3 ? 2.5 : 4} />
            ))}
          </g>
          <circle className="scene-orb" cx="395" cy="345" r="86" opacity=".25" />
          <circle className="scene-orb" cx="395" cy="345" r="62" />
          <path className="scene-cloud" d="M700 330a26 26 0 0 1 8-51 40 40 0 0 1 76-10 32 32 0 0 1 46 30 16 16 0 0 1-4 31z" />
          <path className="scene-cloud scene-cloud-2" d="M250 215a20 20 0 0 1 6-39 32 32 0 0 1 60-8 25 25 0 0 1 36 23 13 13 0 0 1-3 24z" />
          <path className="scene-far" d="M0 470C150 370 270 380 400 440s250-90 420-40 260 10 380 50v150H0z" />
          <path className="scene-mid" d="M0 510c180-70 330-30 480-10s300-70 460-30 180 20 260 10v120H0z" />
          <Tree x={300} scale={0.9} />
          <Tree x={930} scale={1.05} />
          <Tree x={1080} scale={0.8} />
          <Tree x={110} scale={1.1} />
          <path className="scene-near" d="M0 540c200-50 420 0 620-20s380-20 580 0v80H0z" />
          <path className="scene-grass" d="M0 572l30-16 14 14 26-20 20 18 40-14 30 14 34-18 26 18 44-14 30 12 36-18 24 18 46-12 30 12 34-18 28 18 44-14 30 14 38-18 24 18 44-12 32 12 34-18 26 18 46-14 28 14 36-18 26 18 44-12 32 12 34-18 26 16 40-12 28 16 36-18 24 16 44-14 30 16 36-18V600H0z" />
        </svg>
      </div>
      <div className="pet-branch absolute right-[calc(50%-8.5rem)] bottom-[21%] left-0 h-5 compact:right-[calc(50%-6.5rem)] rail:right-[calc(38%-5.5rem)] compact:h-4" aria-hidden>
        <Leaf className="absolute -top-5 -right-3 size-7" />
        <Leaf className="absolute -right-6 -bottom-3 size-6 rotate-90" />
        <Leaf className="absolute top-3 left-[18%] size-8 rotate-120" />
      </div>
      {props.bird && (
        <div className="absolute bottom-[calc(21%+0.85rem)] left-1/2 aspect-[4/5] h-[58%] -translate-x-1/2 compact:h-[52%] rail:left-[62%] rail:h-[50%] compact:bottom-[calc(21%+0.6rem)]">
          {props.bird}
        </div>
      )}
      {props.children}
    </section>
  );
}
