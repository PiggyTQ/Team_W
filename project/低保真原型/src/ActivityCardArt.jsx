import React from 'react';

// Each drawing depicts the activity itself and follows the card's ink and paper colors.
const drawings = {
  assemble: [
    'M45 27h40v36H45zM45 34h-8m8 10h-8m8 10h-8m48-20h8m-8 10h18v15h15M85 54h8M61 38h9v13h-9zM103 33q9 8 0 16m6-22q16 14 0 28M34 63h-7V40h10',
    'M45 27h40v36H45z',
  ],
  data: [
    'M29 21h97v45H29zM29 31h97M35 26h2m4 0h2M42 40h21m-21 7h21m-21 7h21m-14-14v14m7-14v14M74 58h40M77 53l9-9 8 4 11-11m-6 0h6v6M79 57v-5m15 5v-9m10 9V37',
    'M73 36h42v23H73z',
  ],
  brand: [
    'M35 23h56v42H35zM43 31h40v26H43zM50 49l7-12 6 8 5-5 8 9zM96 61l3-9 17-21 6 5-17 21zM113 34l6 5M98 57l4 3M46 71h34m-31-3v6m10-6v4m10-4v6m9-6v4',
    'M50 49l7-12 6 8 5-5 8 9z',
  ],
  mentor: [
    'M30 37l22-11 21 10 23-10 25 11v27l-25-10-23 11-21-11-22 11zM52 26v28m21-18v29m23-39v28M42 46l11-7 19 9 14-7M90 37c-7-7-8-13-3-17 4-4 11-2 13 2 3 5-2 11-6 15l-2 2zM90 26h3',
    'M30 37l22-11 21 10v29l-21-11-22 11z',
  ],
  pitch: [
    'M38 30h57v32H38zM46 39h40m-40 7h26m-17 16-4 7m26-7 4 7M99 41h7l15-8v22l-15-8h-7zM106 47l2 10h5l-3-8M126 40l5-2m-5 7h6m-6 3 5 2M31 68h65',
    'M106 41l15-8v22l-15-8z',
  ],
  archive: [
    'M32 34h28l6 7h18v25H32zM38 34v-7h25l6 7h11v7M45 51h25m-25 6h17M89 38h27l6 6v19H89zM115 38v7h7m-23 7h13m-13 5h8M41 69h73',
    'M32 34h28l6 7h18v25H32z',
  ],
  repair: [
    'M29 27h63v41H29zM37 35h47v23H37zM40 47h9l6-8 8 13 6-8h12M72 63h10M48 70v4m25-4v4M100 56l11-13c-3-6-1-11 4-14l-1 8 6 4 7-4c0 6-5 11-11 11l-10 13c-2 3-7-2-6-5z',
    'M37 35h47v23H37z',
  ],
  experiment: [
    'M53 22h21m-17 0v15L43 61c-2 4 1 7 5 7h31c5 0 7-3 5-7L70 37V22M49 53h29M59 58h2m7 5h2M105 31h13m-11 0v28a4 4 0 0 0 9 0V31m-9 18h9m-18 7v14m25-14v14M95 70h31M80 29l6-5m-1 13 7-1',
    'M49 53h29l6 9c1 4-1 6-5 6H48c-4 0-6-2-4-6z',
  ],
  film: [
    'M31 23h91v48H31zM37 29h56v25H37zM57 36l13 6-13 6zM100 30h15m-15 6h10m-10 6h15m-15 6h8M36 60h80v6H36zm23 0v6m24-6v6m18-6v6M73 55v14',
    'M37 29h56v25H37z',
  ],
  listen: [
    'M38 45a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm-12 26c2-11 21-11 24 0m53-26a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM91 71c2-11 21-11 24 0M46 25h43v21H63l-9 7v-7h-8zM57 33h21m-21 6h13M119 46h8v19h-8m1-9h6',
    'M46 25h43v21H63l-9 7v-7h-8z',
  ],
  team: [
    'M66 35c-7-9 2-18 10-16 8-2 17 7 10 16l-4 4v7H70v-7zM71 50h10m-8 3h6M49 47a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm27 12a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm27-12a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM39 69c1-11 18-11 20 0m7 7c1-7 18-7 20 0m7-7c1-11 18-11 20 0M48 39l12-9m44 9-12-9',
    'M66 35c-7-9 2-18 10-16 8-2 17 7 10 16l-4 4v7H70v-7z',
  ],
  reconcile: [
    'M34 27h37v39l-5-3-5 3-5-3-5 3-5-3-5 3-7-3zM42 36h21m-21 7h21m-21 7h21m-21 7h13M83 29h33v37H83zM83 39h33m-22 0v27m11-27v27M89 45h3m7 0h3m6 0 2 2 3-4M89 54h3m7 0h3m6 0 2 2 3-4M74 46h6',
    'M34 27h37v39l-5-3-5 3-5-3-5 3-5-3-5 3-7-3z',
  ],
  fieldwork: [
    'M23 66h106M27 58l19-20 13 10 20-22 24 26 9-6 14 12M73 32l7-7 8 9M38 64V45m-4 0h8m-6 7h4m-4 6h4M92 41h25v27H92zM98 47h12m-12 5h9m-9 5h13M52 65h23m-13-3 4-8 4 8',
    'M92 41h25v27H92z',
  ],
  sources: [
    'M38 24h45l9 9v35H38zM83 24v10h9M46 38h30m-30 7h24m-24 7h13m-13 7h19M82 50a14 14 0 1 0 28 0 14 14 0 0 0-28 0zm24 11 13 11M89 50l5 4 9-9M99 26h14m-3-3 3 3-3 3',
    'M82 50a14 14 0 1 0 28 0 14 14 0 0 0-28 0z',
  ],
  layout: [
    'M28 29l32-7 33 7 31-7v43l-31 7-33-7-32 7zM60 22v43m33-36v43M36 59h12v-9h20V35h13v22h21V37h14M110 42l6-5-6-5M38 36h12v8H38zM68 56h9v7h-9z',
    'M28 29l32-7v43l-32 7zM93 29l31-7v43l-31 7z',
  ],
  teach: [
    'M30 43c14-5 30-4 44 6v22c-16-10-30-10-44-6zM74 49c14-10 30-11 44-6v22c-14-4-28-4-44 6M38 50c8-1 17 0 24 4m-24 3c8-1 17 0 24 4m23-6c7-4 16-5 24-4m-24 11c7-4 16-5 24-4M61 22h34v15H81l-7 5v-5H61zM70 29h16',
    'M61 22h34v15H81l-7 5v-5H61z',
  ],
  initiative: [
    'M30 30h49v35H30zM30 40h49m-37-16v11m24-11v11m-27 13h8m7 0h8m-23 8h8m7 0h8M85 51l20-6 13-10v30l-13-9-20-3zM94 54l3 13h8l-4-12m24-13 6-3m-6 11h7m-7 6 6 3',
    'M105 45l13-10v30l-13-9z',
  ],
  check: [
    'M44 28H34v42h48V28H72M45 25h6c2-6 12-6 14 0h6v10H45zM43 44l3 3 4-5m6 3h16m-29 9 3 3 4-5m6 3h16m-29 9 3 3 4-5m6 3h16M94 45l15-6 15 6-15 6zM94 45v17l15 8 15-8V45m-15 6v19',
    'M94 45l15-6 15 6-15 6zM45 25h6c2-6 12-6 14 0h6v10H45z',
  ],
  model: [
    'M29 28h47v41H29zM35 35h34m-34 28h34M39 53l13-12 14 12v6H39zM52 41v18M80 47h12m-4-4 4 4-4 4M98 41l14-7 15 7-15 7zM98 41v18l14 9 15-9V41m-15 7v20M105 30h15',
    'M98 41l14-7 15 7-15 7z',
  ],
  debug: [
    'M28 24h87v42H28zM28 34h87M34 29h2m4 0h2M40 44l5 4-5 4m9 0h8m-18 6h14M64 42h18m-18 7h11m-11 8h13M84 50a12 12 0 1 0 24 0 12 12 0 0 0-24 0zm20 10 13 11M92 50h8m-4-4v8M120 24l6 6m-6 0 6-6',
    'M84 50a12 12 0 1 0 24 0 12 12 0 0 0-24 0z',
  ],
  interface: [
    'M42 21h42v52H42zM48 29h30v11H48zM48 46h11v9H48zm19 0h11v9H67zM51 62h24m-17 5h10M93 63l3-9 20-23 6 5-20 23zM113 35l6 5M95 58l5 3M92 25h24',
    'M48 29h30v11H48z',
  ],
  volunteer: [
    'M28 38l10-13h40l10 13zM33 38v31m50-31v31M29 58h57M40 44h15v11H40zM46 46v7m-4-3h8M99 48a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-11 23c2-9 19-10 22 0m7-13 12-5m-12 9 12-5M58 42h19m-18 5h15',
    'M28 38l10-13h40l10 13z',
  ],
  organize: [
    'M27 30h45v36H27zM27 40h45M37 25v10m24-10v10M36 48h8m10 0h8m-26 8h8m10 0h8M104 39l-13 20h28zM104 34a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM91 54a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm28 0a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM75 49h10',
    'M104 39l-13 20h28z',
  ],
};

export default function ActivityCardArt({id}) {
  const [line, accent] = drawings[id] ?? [];
  if (!line) return null;
  return <svg className="iq-activity-drawing" viewBox="0 0 152 84" fill="none" aria-hidden="true" focusable="false">
    <path d={accent} fill="currentColor" opacity=".14"/>
    <path d={line} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

// The hand meets a different point on each prop, in the front illustration's coordinates.
const backPoses = {
  assemble: {hand: [45, 45]},
  data: {right: true, hand: [104, 45], rise: 5},
  brand: {right: true, hand: [103, 56]},
  mentor: {hand: [52, 49], rise: 3},
  pitch: {right: true, hand: [110, 55]},
  archive: {hand: [41, 57]},
  repair: {right: true, hand: [110, 51], rise: 3},
  experiment: {hand: [50, 57]},
  film: {hand: [39, 64], rise: 4},
  listen: {right: true, hand: [111, 59]},
  team: {hand: [48, 54], rise: 5},
  reconcile: {right: true, hand: [107, 55]},
  fieldwork: {right: true, hand: [108, 54]},
  sources: {right: true, hand: [110, 63], rise: 5},
  layout: {hand: [54, 52], rise: 3},
  teach: {right: true, hand: [104, 56]},
  initiative: {hand: [41, 52]},
  check: {hand: [48, 54], rise: 3},
  model: {right: true, hand: [116, 56]},
  debug: {right: true, hand: [106, 59], rise: 4},
  interface: {right: true, hand: [101, 53]},
  volunteer: {hand: [37, 55], rise: 2},
  organize: {hand: [39, 48]},
};

function CheeseIllustration() {
  return <g>
    <path d="M16 66q-9 0-8 6c1 5 15 6 19 2l2-7m12-1c8-2 16 1 17 6s-14 7-20 3l-3-7" fill="#244971" stroke="#173657" strokeWidth="2"/>
    <path d="M6 31C6 22 10 13 18 12c8-1 9-7 20-7 8 0 12 6 15 12 7 5 11 18 11 28 0 15-8 24-26 26C19 73 7 67 3 55c-3-9 3-16 3-24Z" fill="#ffd361" stroke="#ab722c" strokeWidth="2"/>
    <path d="M5 47c2 12 12 19 30 19 13 0 23-6 28-11-3 10-10 15-25 16C20 73 8 68 4 57c-1-4-1-7 1-10Z" fill="#efaa3d"/>
    <path d="M16 16c5-1 7-5 13-6" stroke="#fff0af" strokeWidth="3" strokeLinecap="round"/>
    <path d="M30 18c0-3 6-4 7 0 1 3-2 4-3 6m0 3h.1" stroke="#c98930" strokeWidth="2.6" strokeLinecap="round"/>
    <circle cx="14" cy="54" r="3.9" fill="#edaa43"/>
    <circle cx="56" cy="25" r="3.3" fill="#efac40"/>
    <g stroke="#183a60" strokeWidth="2.8">
      <circle cx="21" cy="39" r="10.3" fill="#fff1c6"/>
      <circle cx="45" cy="38" r="10.7" fill="#fff1c6"/>
      <path d="M31.3 38.6h3M9 36l-4-1m51 0 6-2m-44-11q3-2 6-1m20-1q4-2 7 1" strokeLinecap="round"/>
    </g>
    <circle cx="24" cy="39" r="3" fill="#183a60"/>
    <circle cx="48" cy="38" r="3" fill="#183a60"/>
    <path d="M28 53q5 5 11-1" stroke="#9a5328" strokeWidth="2.2" strokeLinecap="round"/>
  </g>;
}

export function ActivityBackArt({id}) {
  const [line, accent] = drawings[id] ?? [];
  const pose = backPoses[id];
  if (!pose || !line) return null;

  const {right, hand, rise = 0} = pose;
  const propX = right ? 5 : 65;
  const propY = 15 - rise;
  const propScale = .92;
  const handX = propX + hand[0] * propScale;
  const handY = propY + hand[1] * propScale;
  const shoulderX = right ? 131 : 69;
  const shoulderY = 66;
  const elbowX = (shoulderX + handX) / 2;
  const elbowY = Math.max(shoulderY, handY) + 4;
  const arm = `M${shoulderX} ${shoulderY}Q${elbowX} ${elbowY} ${handX} ${handY}`;

  return <svg className="iq-card-scene" viewBox="0 0 200 106" fill="none" aria-hidden="true" focusable="false">
    <path d="M14 86c24-5 46-5 73-3 36 3 63-1 99 3v11H14Z" fill="currentColor" opacity=".07"/>
    <path d="M17 92h166" stroke="currentColor" opacity=".2" strokeLinecap="round"/>
    <g transform={`translate(${propX} ${propY}) scale(${propScale})`}>
      <path d={accent} fill="currentColor" opacity=".17"/>
      <path d={line} stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
    <ellipse cx={right ? 149 : 51} cy="92" rx="29" ry="4" fill="#263f60" opacity=".12"/>
    <g transform={right ? 'translate(178 19) scale(-.92 .92)' : 'translate(22 19) scale(.92)'}>
      <CheeseIllustration/>
    </g>
    <path d={arm} stroke="#b87b2f" strokeWidth="9" strokeLinecap="round"/>
    <path d={arm} stroke="#ffcf5c" strokeWidth="6.5" strokeLinecap="round"/>
    <circle cx={handX} cy={handY} r="4.2" fill="#ffdb74" stroke="#b87b2f" strokeWidth="1.25"/>
  </svg>;
}

