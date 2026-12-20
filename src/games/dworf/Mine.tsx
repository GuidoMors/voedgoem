import { memo, type ReactNode } from "react";

const SIDE_ENDS: Record<string, [number, number]> = { N: [50, 0], E: [100, 50], S: [50, 100], W: [0, 50] };
// A path from the middle of a tile to each open side. A tile is 100 units wide.
export const tunnelPath = (sides: string, x = 0, y = 0) => [...sides].map(side => `M${x + 50} ${y + 50}L${x + SIDE_ENDS[side][0]} ${y + SIDE_ENDS[side][1]}`).join("");

export function TunnelTile({ sides }: { sides: string }) {
  const d = tunnelPath(sides);
  return (
    <svg className="dworf-piece" viewBox="0 0 100 100" aria-hidden="true" fill="none" strokeLinecap="round">
      <path d={d} stroke="#0a1216" strokeWidth="66" />
      <path d={d} stroke="#e0a050" strokeWidth="46" />
    </svg>
  );
}

// The same rocks every time, so the mine does not change while playing.
function makeRocks(width: number, height: number, count: number, seed: number) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const x = 45 + random() * (width - 90), y = 35 + random() * (height - 70), size = 8 + random() * 26;
    const points = [0, 1, 2, 3, 4].map(corner => {
      const angle = corner / 5 * 6.28 + random() * 0.7;
      return `${Math.round(x + Math.cos(angle) * size * 1.3)},${Math.round(y + Math.sin(angle) * size * 0.8)}`;
    }).join(" ");
    return <polygon key={`${x}-${y}`} points={points} fill={random() > 0.5 ? "#23353b" : "#192a31"} />;
  });
}

const CAMP_ROCKS = makeRocks(1440, 600, 56, 11);
export const CampRocks = () => <svg className="dworf-camp-rocks" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMin slice" aria-hidden="true">{CAMP_ROCKS}</svg>;

export const Grass = () => (
  <svg className="dworf-grass" viewBox="0 0 1440 26" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 0H1440V10L1380 18 1300 8 1210 20 1120 9 1040 16 930 6 840 19 760 10 650 20 560 8 470 17 380 7 300 19 200 9 110 18 40 8 0 14Z" fill="#0c151b" />
    <path d="M0 14L40 8 110 18 200 9 300 19 380 7 470 17 560 8 650 20 760 10 840 19 930 6 1040 16 1120 9 1210 20 1300 8 1380 18 1440 10" fill="none" stroke="#5f8a5a" strokeWidth="5" vectorEffect="non-scaling-stroke" />
  </svg>
);

interface MineProps {
  rows: number;
  cols: number;
  ladder: number;
  tunnels: { cell: number; sides: string }[];
  lights: number[];
  monsters: number[];
}

// The carved mine below the cells: rock, tunnels, the ladder room, lamplight and the glow of monsters.
export const MineArt = memo(function MineArt({ rows, cols, ladder, tunnels, lights, monsters }: MineProps) {
  const width = cols * 100, height = rows * 100;
  const at = (cell: number): [number, number] => [cell % cols * 100, Math.floor(cell / cols) * 100];
  const d = [{ cell: ladder, sides: "NESW" }, ...tunnels].map(item => tunnelPath(item.sides, ...at(item.cell))).join("");
  const [ladderX, ladderY] = at(ladder);
  const room = (r: number, fill: string) => <circle cx={ladderX + 50} cy={ladderY + 52} r={r} fill={fill} />;
  const marks = Array.from({ length: rows * cols }, (_, cell) => cell).filter(cell => cell % cols && cell >= cols)
    .map(cell => { const [x, y] = at(cell); return `M${x - 5} ${y}h10M${x} ${y - 5}v10`; }).join("");
  const area = { x: 0, y: 0, width, height };
  return (
    <svg className="dworf-mine" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <filter id="dworf-rough" {...area} filterUnits="userSpaceOnUse">
          <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="15" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <radialGradient id="dworf-lamp"><stop offset="0" stopColor="#ffd98a" stopOpacity=".95" /><stop offset=".4" stopColor="#ffb347" stopOpacity=".5" /><stop offset="1" stopColor="#ff9a2e" stopOpacity="0" /></radialGradient>
        <radialGradient id="dworf-dread"><stop offset="0" stopColor="#ff5a36" stopOpacity=".95" /><stop offset="1" stopColor="#d0220a" stopOpacity="0" /></radialGradient>
        <mask id="dworf-dug" {...area} maskUnits="userSpaceOnUse">
          <g filter="url(#dworf-rough)" fill="none" strokeLinecap="round"><path d={d} stroke="#fff" strokeWidth="46" />{room(57, "#fff")}</g>
        </mask>
      </defs>
      {makeRocks(width, height, 130, 7)}
      <path d={marks} stroke="#4c656c" strokeWidth="2" fill="none" />
      <g filter="url(#dworf-rough)" fill="none" strokeLinecap="round">
        <path d={d} stroke="#0a1216" strokeWidth="66" />{room(68, "#0a1216")}
        <path d={d} stroke="#6e4a2c" strokeWidth="48" />{room(58, "#6e4a2c")}
      </g>
      <g mask="url(#dworf-dug)">
        <rect width={width} height={height} fill="#79502e" />
        {lights.map(cell => { const [x, y] = at(cell); return <circle key={cell} cx={x + 50} cy={y + 50} r="95" fill="url(#dworf-lamp)" />; })}
        {monsters.map(cell => { const [x, y] = at(cell); return <circle key={cell} cx={x + 50} cy={y + 50} r="125" fill="url(#dworf-dread)" />; })}
      </g>
    </svg>
  );
}, (before, after) => JSON.stringify(before) === JSON.stringify(after));

export const Gem = () => (
  <svg className="dworf-gem" viewBox="0 0 100 100" aria-hidden="true">
    <g transform="translate(50 50) scale(.95)" stroke="#0a1216" strokeWidth="3" strokeLinejoin="round">
      <path d="M-22-12L-11-25H11L22-12 0 24Z" fill="#2fb6a8" /><path d="M-22-12H22M-8-12L0 24 8-12 0-25Z" fill="#9df0df" />
    </g>
  </svg>
);

export function GoalDoor({ kind, children }: { kind: "closed" | "gold" | "lair"; children?: ReactNode }) {
  const [fill, edge] = { closed: ["#0a1216", "#8fa5a6"], gold: ["#6b4a0c", "#ffd98a"], lair: ["#3b0f0a", "#ff6a4a"] }[kind];
  return (
    <svg className="dworf-goal" viewBox="0 0 100 100" aria-hidden="true">
      <path d="M14 90V46a36 36 0 0 1 72 0v44z" fill={fill} stroke={edge} strokeWidth="6" />
      {children}
    </svg>
  );
}

export const GoldPile = () => (
  <g stroke="#5f3f06" strokeWidth="2.5">
    {[[36, 76], [50, 78], [64, 76], [43, 66], [57, 66], [50, 56]].map(([x, y]) => <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="10" ry="6" fill="#ffd24a" />)}
  </g>
);
export const ClawMarks = () => <path d="M34 38l-6 34M50 34l-4 42M67 38l-4 34" fill="none" stroke="#ff6a4a" strokeWidth="6" strokeLinecap="round" />;
